#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
我的自选 · 看盘 — 本地服务
- 托管前端静态文件
- 代理腾讯行情接口并解析（A股 / ETF / 港股 / 美股）
- K线数据：分时 / 日K / 周K / 月K / 4H / 6H / 8H
- 自选股列表读写 /api/watchlist
- 股票搜索 /api/search
仅使用 Python 标准库，无需安装任何依赖。
"""
import http.server
import http.client
import ssl
import socketserver
import urllib.request
import urllib.parse
import json
import os
import re
import time
import gzip
import socket
import hashlib
import base64
import threading
import sys
from concurrent.futures import ThreadPoolExecutor

BASE = os.path.dirname(os.path.abspath(__file__))
WATCHLIST = os.path.join(BASE, "watchlist.json")
PORT = 8765

QUOTE_API = "https://qt.gtimg.cn/q="
SINA_FUTURES_API = "https://hq.sinajs.cn/list="
SEARCH_API = "https://smartbox.gtimg.cn/s3/?t=all&q="
KLINE_CN = "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param="
KLINE_HK = "https://web.ifzq.gtimg.cn/appstock/app/hkfqkline/get?param="
KLINE_US = "https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get?param="
MINUTE_API = "https://web.ifzq.gtimg.cn/appstock/app/minute/query?code="
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

# ---- 富途 OpenAPI（可选数据源）----
# 启用后 K线优先走富途 OpenD 网关，数据质量更高（复权/前复权完整、成交量精确）。
# 需：1) 富途牛牛 + OpenD 网关运行；2) pip install futu；3) futu_config.json enabled=true。
# 未配置/未安装时自动回退到同花顺/东方财富/腾讯，零影响。
_FUTU_CONFIG = {}
try:
    with open(os.path.join(BASE, "futu_config.json"), encoding="utf-8") as _f:
        _FUTU_CONFIG = json.load(_f)
except Exception:
    _FUTU_CONFIG = {}
_FUTU_ENABLED = _FUTU_CONFIG.get("enabled", False)
_FUTU_HOST = _FUTU_CONFIG.get("opend_host", "127.0.0.1")
_FUTU_PORT = _FUTU_CONFIG.get("opend_port", 11111)

# ---- TickDB 实时行情 API（可选增强源）----
# 配置 API Key 后启用：优先用于美股/港股实时报价与 K线，并支持加密/外汇/贵金属新品种。
# 未配置 Key 时完全不影响原有腾讯/Yahoo 逻辑（零侵入）。
# Key 来源（不进版本库、不进公开站）：1) 环境变量 TICKDB_API_KEY；2) 本目录 tickdb_config.json {"api_key":"..."}
TICKDB_BASE = "https://api.tickdb.ai"
TICKDB_API_KEY = os.environ.get("TICKDB_API_KEY", "")
if not TICKDB_API_KEY:
    try:
        with open(os.path.join(BASE, "tickdb_config.json"), encoding="utf-8") as _f:
            TICKDB_API_KEY = json.load(_f).get("api_key", "")
    except Exception:
        TICKDB_API_KEY = ""

# ---- 世界指数（本地快照兜底；原 investing.com 境外实时源已移除）----
WORLD_INDICES_TTL = 300  # 5 分钟
_WORLD_INDICES_CACHE = {"t": 0, "data": None}

# idx_ 内部代码 -> investing.com slug 映射
_WORLD_INDEX_MAP = {
    "idx_DAX": "germany-30",
    "idx_FTSE": "uk-100",
    "idx_CAC": "france-40",
    "idx_STOXX50E": "eu-stoxx50",
    "idx_N225": "japan-ni225",
    "idx_KOSPI": "kospi",
    "idx_SENSEX": "sensex",
    "idx_ASX200": "aus-200",
    "idx_STI": "singapore-straits-time",
    "idx_KLCI": "ftse-malaysia-klci",
    "idx_TWII": "taiwan-weighted",
    "idx_VN30": "vn-30",
    "idx_IBOV": "bovespa",
    "idx_MXX": "ipc",
    "idx_TSX": "s-p-tsx-composite",
    "idx_JSE": "ftse-jse-top-40",
    "idx_MOEX": "mcx",
    "idx_MERVAL": "merv",
}

# 美股完整代码缓存: usAAPL -> usAAPL.OQ
_US_SYMBOL_CACHE = {}

# 行情缓存（v2：按单只代码缓存 + 「先旧后新」）
# 旧实现按「整串代码」缓存且只有 64 条上限——自选表格 1180 只会产生 20+ 个不同代码串，
# 很快就把指数条那串（最慢、含 BTC/黄金/标普 等 8s 超时源）挤掉，导致每轮刷新都重抓 4~11 秒。
# 现改为：code -> (ts, quote)；新鲜期内直接用；过期但在 QUOTE_STALE 内先返回旧值再后台刷新；
# 抓不到的代码写「负缓存」，避免反复去撞超时的慢源。
_QUOTE_ITEM_CACHE = {}
_QUOTE_BG_BUSY = set()      # 正在后台刷新的代码
_QUOTE_FAIL_TS = {}         # code -> 上次刷新失败时间（避免高频重试）
_QUOTE_LOCK = threading.Lock()
QUOTE_TTL = 15              # 新鲜期（秒）
QUOTE_STALE = 300           # 陈旧可返回期（秒）：先给旧值，后台刷新
QUOTE_NEG_TTL = 60          # 负缓存期：取不到的代码这段时间内不再重试
QUOTE_REFRESH_GAP = 10      # 同一代码两次后台刷新最小间隔（秒）

# 静态文件内容缓存：mtime 变化才重读并重新 gzip
_STATIC_CACHE = {}
_STATIC_LOCK = threading.Lock()

# 抓取线程池（行情分批并发）
_POOL = ThreadPoolExecutor(max_workers=8)

# ---------------------------------------------------------------- 基础工具

_CONN_POOL = {}
_CONN_LOCK = threading.Lock()


def _pool_get(host):
    with _CONN_LOCK:
        lst = _CONN_POOL.get(host)
        if lst:
            return lst.pop()
    return None


def _pool_put(host, conn):
    with _CONN_LOCK:
        lst = _CONN_POOL.setdefault(host, [])
        if len(lst) < 4:
            lst.append(conn)
            return
    try:
        conn.close()
    except Exception:
        pass


# 本地 Clash 代理（系统代理即 127.0.0.1:7890）。服务端用 http.client
# 直连 https 时不认系统代理，而东方财富/腾讯 K线接口对直连常返回 RESET，
# 因此 K线类请求统一经此代理建 CONNECT 隧道。
_PROXY = None


def _proxy():
    global _PROXY
    if _PROXY is None:
        p = None
        for k in ("https_proxy", "HTTPS_PROXY", "http_proxy", "HTTP_PROXY"):
            v = os.environ.get(k)
            if v:
                up = urllib.parse.urlsplit(v)
                if up.hostname:
                    p = (up.hostname, up.port or 7890)
                    break
        _PROXY = p or ("127.0.0.1", 7890)
    return _PROXY


def _tunneled_get(proxy, host, path, headers, timeout):
    """经**明文 HTTP 代理**建 CONNECT 隧道，再对目标手动做 TLS，返回响应字节。

    注意：Clash 的 7890 是明文 HTTP 代理，不能用 HTTPSConnection（会先和代理
    做 TLS 握手而被 RESET）。正确姿势是 HTTPConnection 连代理 -> set_tunnel
    目标 -> connect() 发 CONNECT -> 再把隧道 socket 包成 TLS。
    """
    conn = http.client.HTTPConnection(proxy[0], proxy[1], timeout=timeout)
    conn.set_tunnel(host, 443)
    conn.connect()  # 发送 CONNECT，建立到目标 443 的明文隧道
    ctx = ssl.create_default_context()
    conn.sock = ctx.wrap_socket(conn.sock, server_hostname=host)  # 隧道上做 TLS
    try:
        conn.request("GET", path, headers=headers)
        resp = conn.getresponse()
        data = resp.read()
    finally:
        try:
            conn.close()
        except Exception:
            pass
    if resp.status != 200:
        raise RuntimeError("tunnel status %s" % resp.status)
    return data


def _direct_get(host, path, headers, timeout):
    """直连 https（http.client 会自动对目标做 TLS）。"""
    conn = http.client.HTTPSConnection(host, timeout=timeout)
    try:
        conn.request("GET", path, headers=headers)
        resp = conn.getresponse()
        data = resp.read()
    finally:
        try:
            conn.close()
        except Exception:
            pass
    if resp.status != 200:
        raise RuntimeError("direct status %s" % resp.status)
    return data


def _fetch_raw(url, timeout=10, extra_headers=None, pool=True):
    """GET 抓取。

    行情接口每 3 秒打一次，pool=True 时复用长连接（直连对行情主机可用，
    实测单次 ~40ms）；失败时回退 urllib（认系统代理）。

    pool=False 用于 K线类：http.client 直连 https 不认系统代理，且东方财富/
    腾讯 K线接口对直连常返回 RESET（"Remote end closed connection"），会白白
    耗 2~4s 才回退慢速源。因此 K线请求**优先经本地 Clash 代理（127.0.0.1:7890）
    建 CONNECT 隧道**，代理不可用再退直连，最后退 urllib。
    """
    headers = {**UA, "Connection": "keep-alive" if pool else "close"}
    if extra_headers:
        headers.update(extra_headers)
    parts = urllib.parse.urlsplit(url)
    if parts.scheme == "https" and parts.hostname:
        host = parts.hostname
        path = parts.path + (("?" + parts.query) if parts.query else "")
        if pool:
            # 行情轮询：直连 + 连接池（直连对行情主机可用，pool 显著降耗时）
            conn = _pool_get(host)
            for attempt in (0, 1):
                if conn is None:
                    conn = http.client.HTTPSConnection(host, timeout=timeout)
                try:
                    conn.request("GET", path, headers=headers)
                    resp = conn.getresponse()
                    data = resp.read()
                    if resp.status == 200:
                        _pool_put(host, conn)
                        return data
                    try:
                        conn.close()
                    except Exception:
                        pass
                    break
                except Exception:
                    try:
                        conn.close()
                    except Exception:
                        pass
                    conn = None  # 复用的连接可能已被对端关闭，重建后再试一次
                    if attempt == 1:
                        break
            # 直连失败 → 回退 urllib（认系统代理）
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        else:
            # K线类：本机常开 Clash TUN，直连 https 已自动经 TUN 路由且最快；
            # 但东方财富对直连极不友好（频繁 RESET），因此对东财 host 优先走本地
            # Clash 明文代理隧道；腾讯 K 线则直连优先。最后统一回退 urllib。
            last_err = None
            em_hosts = ("push2his.eastmoney.com", "push2.eastmoney.com",
                        "datacenter-web.eastmoney.com", "emweb.securities.eastmoney.com")
            em_first = host in em_hosts
            strategies = []
            if em_first:
                strategies = [
                    lambda: _tunneled_get(_proxy(), host, path, headers, timeout),
                    lambda: _direct_get(host, path, headers, timeout),
                ]
            else:
                strategies = [
                    lambda: _direct_get(host, path, headers, timeout),
                    lambda: _tunneled_get(_proxy(), host, path, headers, timeout),
                ]
            for fn in strategies:
                try:
                    return fn()
                except Exception as e:
                    last_err = e
            # 最后回退 urllib（认系统代理，自动处理 CONNECT+TLS）
            try:
                req = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(req, timeout=timeout) as r:
                    return r.read()
            except Exception as e:
                if last_err is not None:
                    raise last_err
                raise

    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def fetch(url, timeout=10, extra_headers=None, pool=True):
    raw = _fetch_raw(url, timeout, extra_headers, pool)
    try:
        return raw.decode("gb18030")
    except Exception:
        return raw.decode("utf-8", errors="replace")


def fetch_json(url, timeout=10, pool=True):
    return json.loads(_fetch_raw(url, timeout, None, pool).decode("utf-8", errors="replace"))


ETF_PREFIX_SH = ("50", "51", "52", "53", "56", "58")
ETF_PREFIX_SZ = ("15", "16", "18")


def classify(code, name=""):
    """判断标的所属市场分类: a / etf / hk / us / index"""
    c = (code or "").lower()
    n = name or ""
    if c.startswith("hf_"):
        return "us"   # 海外期货统一按美元美股展示
    if c.startswith("fx_"):
        return "us"   # 外汇/美元指数（如 fx_DINIW），美元计价
    if c.startswith("nf_"):
        return "fut"  # 国内商品期货（人民币计价，元/吨等）
    if c.startswith("us"):
        return "etf" if ("ETF" in n.upper()) else "us"
    if c.startswith("hk"):
        return "hk"
    if c.startswith("bj"):
        return "a"
    if c.startswith(("sh", "sz")):
        num = c[2:]
        if c.startswith("sh") and num.startswith("000") and len(num) == 6:
            return "index"
        if c.startswith("sz") and num.startswith("399"):
            return "index"
        if c.startswith("sh") and num[:2] in ETF_PREFIX_SH:
            return "etf"
        if c.startswith("sz") and num[:2] in ETF_PREFIX_SZ:
            return "etf"
        if "ETF" in n.upper():
            return "etf"
        return "a"
    return "a"


_WL_NAMES = None
_WL_MARKETS = None
def _wl_name(code):
    """从 watchlist.json 解析代码对应的名称（用于 classify 识别 ETF/基金）。"""
    global _WL_NAMES, _WL_MARKETS
    if _WL_NAMES is None:
        _WL_NAMES, _WL_MARKETS = {}, {}
        try:
            with open(WATCHLIST, encoding="utf-8") as f:
                wl = json.load(f)
            for s in wl.get("stocks", []):
                c = s.get("code")
                if c:
                    _WL_NAMES[c] = s.get("name", "")
                    _WL_MARKETS[c] = s.get("market", "")
        except Exception:
            _WL_NAMES, _WL_MARKETS = {}, {}
    return _WL_NAMES.get(code, "")

def _wl_market(code):
    """从 watchlist.json 取代码显式声明的 market（用于 crypto/fx/metal/index 新品种）。"""
    global _WL_MARKETS
    if _WL_MARKETS is None:
        _wl_name(code)  # 触发懒加载
    return (_WL_MARKETS or {}).get(code, "")


_WL_CODESET = None
def _wl_code_set():
    """watchlist 中登记过的所有代码（小写集合），用于 normalize 时原样放行。"""
    global _WL_CODESET
    if _WL_CODESET is None:
        _wl_name("")  # 触发懒加载 _WL_MARKETS
        _WL_CODESET = {c.lower() for c in (_WL_MARKETS or {})}
    return _WL_CODESET


def normalize_code(raw):
    """把用户输入的各种写法归一化成腾讯行情代码"""
    if not raw:
        return ""
    s = str(raw).strip()
    # 期货(hf_/nf_)、指数(idx_)等自带前缀的内部代码必须原样保留，
    # 否则会被末尾的「全字母→加 us 前缀」规则改写成 usCL 之类（hf_CL 曾因此掉到腾讯兜底拿到高露洁 CL）
    if s.lower().startswith(("hf_", "nf_", "idx_", "fx_")):
        return s
    # 形如 "贵州茅台(600519)" 或 "贵州茅台 600519"
    m = re.search(r"[（(]\s*([A-Za-z]{0,2}\d{4,6}|[A-Za-z.]{1,8})\s*[)）]", s)
    if m:
        s = m.group(1)
    else:
        # 优先匹配带 us 前缀的美股 ticker（含 BRK/B、BRK/A 这类 slash 形式），避免被末尾字母规则截断
        m2 = re.search(r"(us[A-Za-z][A-Za-z./\-]{0,7}|[A-Za-z]{2}\d{4,6}|\d{4,6}|[A-Za-z][A-Za-z.]{0,7})\s*$", s, re.I)
        if m2:
            s = m2.group(1)
    s = s.strip().replace(" ", "")
    low = s.lower()
    # 已在 watchlist 登记过的代码（含 crypto/fx/metal/index 新品种）原样返回，
    # 避免被末尾的 "全字母→加 us 前缀" 规则误改成 usBTCUSDT 之类
    if low in _wl_code_set():
        return s
    if low.startswith(("sh", "sz", "bj", "hk", "us")):
        head, body = low[:2], s[2:]
        if head == "us":
            return "us" + body.upper()
        return head + body
    if re.fullmatch(r"\d{6}", s):
        if s[0] == "6":
            return "sh" + s
        if s[0] in "03":
            return "sz" + s
        if s[0] in "48":
            return "bj" + s
        if s[0] in "159":
            return "sz" + s if s[0] == "1" else "sh" + s
        return "sh" + s
    if re.fullmatch(r"\d{1,5}", s):
        return "hk" + s.zfill(5)
    if re.fullmatch(r"[A-Za-z][A-Za-z.\-]{0,7}", s):
        return "us" + s.upper()
    return s


# ---------------------------------------------------------------- 行情解析

def parse_quote_line(code, data):
    arr = data.split("~")

    def g(i):
        return arr[i] if i < len(arr) else ""

    def num(i):
        v = g(i)
        try:
            return float(v) if v not in ("", "-") else None
        except Exception:
            return None

    name = g(1)
    symbol = g(2)
    market = classify(code, name)

    price = num(3)
    prev_close = num(4)
    openp = num(5)
    high = num(33)
    low = num(34)
    change = num(31)
    change_pct = num(32)
    volume = num(36)
    amount = num(37)
    turnover = num(38)
    pe = num(39)
    pb = num(46) if market in ("a", "etf") else None
    mktcap = num(45)

    # 成交量/额单位归一：统一成 “股” 与 “元”
    low_code = code.lower()
    if market in ("a", "etf", "index") and not low_code.startswith("us"):
        vol_shares = volume * 100 if volume is not None else None   # 手 -> 股
        amt_yuan = amount * 10000 if amount is not None else None   # 万元 -> 元
        currency = "CNY"
    else:
        vol_shares = volume
        amt_yuan = amount
        if low_code.startswith("hk") or market == "hk":
            currency = "HKD"
        else:
            currency = "USD"

    amplitude = None
    if high is not None and low is not None and prev_close:
        amplitude = round((high - low) / prev_close * 100, 2)

    bids, asks = [], []
    for i in range(5):
        bids.append({"price": g(9 + i * 2), "vol": g(10 + i * 2)})
        asks.append({"price": g(19 + i * 2), "vol": g(20 + i * 2)})

    if code.lower().startswith("us") and symbol and "." in symbol:
        _US_SYMBOL_CACHE[code.lower()] = "us" + symbol

    ytd = _ytd_for(code, price)
    sec = _sector_for(code)

    return {
        "code": code,
        "name": name,
        "symbol": symbol,
        "market": market,
        "currency": currency,
        "price": price,
        "prevClose": prev_close,
        "open": openp,
        "high": high,
        "low": low,
        "change": change,
        "changePct": change_pct,
        "volume": vol_shares,
        "amount": amt_yuan,
        "turnover": turnover,
        "pe": pe,
        "pb": pb,
        "mktcap": mktcap,
        "amplitude": amplitude,
        "ytd": ytd,
        "category": sec.get("category", ""),
        "sector": sec.get("sector", ""),
        "industry": sec.get("industry", ""),
        "time": g(30),
        "bids": bids,
        "asks": asks,
    }


def _parse_quote_text(text):
    out = []
    for line in text.split(";"):
        line = line.strip()
        if not line:
            continue
        m = re.match(r'v_([\w.\-]+)="(.*)"', line)
        if not m:
            continue
        if m.group(1) == "pv_none_match":
            continue
        out.append(parse_quote_line(m.group(1), m.group(2)))
    return out


def _fetch_quote_batch(batch):
    try:
        return _parse_quote_text(fetch(QUOTE_API + ",".join(batch)))
    except Exception:
        return []


def _parse_sina_futures_line(code, data):
    """解析新浪财经海外期货行情（如纳指期货 hf_NQ、标普期货 hf_ES）。

    返回字段与 parse_quote_line 保持一致，方便前端统一展示。
    数据格式示例：price,change_pct,buy,sell,high,low,time,prev_close,open,...,date,name,?
    """
    arr = data.split(",")

    def g(i):
        return arr[i] if i < len(arr) else ""

    def num(i):
        v = g(i)
        try:
            return float(v) if v not in ("", "-") else None
        except Exception:
            return None

    price = num(0)
    high = num(4)
    low = num(5)
    time = g(6)
    prev_close = num(7)
    openp = num(8)
    name = g(13)

    # ⚠ 不要拿索引 1 当涨跌幅：海外品种字段并不统一 —— 伦敦金/银现货（hf_XAU / hf_XAG）的
    #   索引 1 放的是「昨收价」，直接读会把 4378.29 当成涨跌幅显示。统一用 price/prevClose 计算。
    change = round(price - prev_close, 2) if price is not None and prev_close else None
    change_pct = round(change / prev_close * 100, 2) if change is not None and prev_close else None

    amplitude = None
    if high is not None and low is not None and prev_close:
        amplitude = round((high - low) / prev_close * 100, 2)

    return {
        "code": code,
        "name": name,
        "symbol": code,
        "market": "us",
        "currency": "USD",
        "price": price,
        "prevClose": prev_close,
        "open": openp,
        "high": high,
        "low": low,
        "change": change,
        "changePct": change_pct,
        "volume": None,
        "amount": None,
        "turnover": None,
        "pe": None,
        "pb": None,
        "mktcap": None,
        "amplitude": amplitude,
        "time": time,
        "bids": [],
        "asks": [],
    }


def _parse_sina_futures_text(text):
    out = []
    for line in text.split(";"):
        line = line.strip()
        if not line:
            continue
        m = re.match(r'var hq_str_([\w.\-]+)="(.*)"', line)
        if not m:
            continue
        code = m.group(1)
        data = m.group(2)
        if not data:
            continue
        out.append(_parse_sina_futures_line(code, data))
    return out


def _fetch_sina_futures_batch(batch):
    try:
        text = fetch(SINA_FUTURES_API + ",".join(batch),
                     extra_headers={"Referer": "https://finance.sina.com.cn"})
        return _parse_sina_futures_text(text)
    except Exception:
        return []


# ---------------- 外汇 / 美元指数（新浪 fx_ 前缀，如美元指数 fx_DINIW） ----------------
# 新浪外汇是「裸代码」（无 wh_/hf_ 前缀），字段布局与 hf_ 期货完全不同，切勿混用：
#   时间,现价,买,卖,?,昨收,最高,最低,现价,名称,日期
#   例：20:57:30,102.7174,102.7174,102.1961,6476,102.2103,102.7223,102.0747,102.7174,美元指数,2026-10-14
# 注意：wh_DINIW / hf_DINIW 均返回空（2026-10-14 实测），只有裸代码 DINIW 有实时数据。

def _parse_sina_fx_line(code, data):
    arr = data.split(",")

    def g(i):
        return arr[i] if i < len(arr) else ""

    def num(i):
        v = g(i)
        try:
            return float(v) if v not in ("", "-") else None
        except Exception:
            return None

    price = num(8)
    if price is None:
        price = num(1)
    prev_close = num(5)
    high = num(6)
    low = num(7)
    name = g(9)
    tm = (g(10) + " " + g(0)).strip()

    change = round(price - prev_close, 4) if price is not None and prev_close else None
    change_pct = round(change / prev_close * 100, 2) if change is not None and prev_close else None

    amplitude = None
    if high is not None and low is not None and prev_close:
        amplitude = round((high - low) / prev_close * 100, 2)

    return {
        "code": code,
        "name": name,
        "symbol": code,
        "market": "us",
        "currency": "USD",
        "price": price,
        "prevClose": prev_close,
        "open": None,
        "high": high,
        "low": low,
        "change": change,
        "changePct": change_pct,
        "volume": None,
        "amount": None,
        "turnover": None,
        "pe": None,
        "pb": None,
        "mktcap": None,
        "amplitude": amplitude,
        "time": tm,
        "bids": [],
        "asks": [],
    }


def _fetch_sina_fx_batch(batch):
    try:
        # 查询时剥掉 fx_ 前缀（新浪外汇是裸代码）；返回时加回，保证缓存键与前端一致
        bare = [c[3:] for c in batch]
        text = fetch(SINA_FUTURES_API + ",".join(bare),
                     extra_headers={"Referer": "https://finance.sina.com.cn"})
        out = []
        for line in text.split(";"):
            line = line.strip()
            if not line:
                continue
            m = re.match(r'var hq_str_([\w.\-]+)="(.*)"', line)
            if not m or not m.group(2):
                continue
            out.append(_parse_sina_fx_line("fx_" + m.group(1), m.group(2)))
        return out
    except Exception:
        return []


# ---------------- 国内商品期货（新浪 nf_ 前缀，如螺纹钢 nf_RB0） ----------------

def _parse_sina_nf_line(code, data):
    """解析新浪财经「国内商品期货」行情。

    ⚠ 字段布局与海外 hf_ 完全不同，切勿混用：
      0 名称  1 时间HHMMSS  2 开  3 高  4 低  5 均价  6 买价  7 卖价  8 最新价
      9 结算价  10 昨结算价  11 买量  12 卖量  13 持仓量  14 成交量  15 交易所  16 品种  17 日期
    涨跌基准取「昨结算价」（国内期货惯例），不是昨收。
    """
    arr = data.split(",")

    def g(i):
        return arr[i] if i < len(arr) else ""

    def num(i):
        v = g(i)
        try:
            return float(v) if v not in ("", "-") else None
        except Exception:
            return None

    raw_name = (g(0) or "").strip()
    name = raw_name.replace("连续", "") or (g(16) or code)
    price = num(8)
    base = num(10)
    change = round(price - base, 2) if price is not None and base else None
    change_pct = round(change / base * 100, 2) if change is not None and base else None
    high, low, openp = num(3), num(4), num(2)
    amplitude = None
    if high is not None and low is not None and base:
        amplitude = round((high - low) / base * 100, 2)
    t = g(1)
    tstr = ("%s:%s:%s" % (t[0:2], t[2:4], t[4:6])) if len(t) == 6 else t

    return {
        "code": code,
        "name": name,
        "symbol": code,
        "market": "fut",
        "currency": "CNY",
        "price": price,
        "prevClose": base,
        "open": openp,
        "high": high,
        "low": low,
        "change": change,
        "changePct": change_pct,
        "volume": num(14),
        "amount": None,
        "turnover": None,
        "pe": None,
        "pb": None,
        "mktcap": None,
        "openInterest": num(13),
        "amplitude": amplitude,
        "time": tstr,
        "exchange": g(15),
        "bids": [],
        "asks": [],
    }


def _parse_sina_nf_text(text):
    out = []
    for line in text.split(";"):
        line = line.strip()
        if not line:
            continue
        m = re.match(r'var hq_str_([\w.\-]+)="(.*)"', line)
        if not m:
            continue
        code = m.group(1)
        data = m.group(2)
        if not data:
            continue
        out.append(_parse_sina_nf_line(code, data))
    return out


def _fetch_sina_nf_batch(batch):
    """国内商品期货行情（新浪 nf_）。一次可批量 25~60 个，失败返回空。"""
    try:
        text = fetch(SINA_FUTURES_API + ",".join(batch),
                     extra_headers={"Referer": "https://finance.sina.com.cn"})
        return _parse_sina_nf_text(text)
    except Exception:
        return []


_FUT_KLINE_URL = {
    # ⚠ 不能再拿 % 做占位符：URL 里已有 %20（jsonp 的 var%20_t），会被当成格式符报
    #   "unsupported format character"。统一用 {sym} 占位 + replace。
    "hf": ("https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_t=/"
           "GlobalFuturesService.getGlobalFuturesDailyKLine?symbol={sym}"),
    "nf": ("https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_t=/"
           "InnerFuturesNewService.getDailyKLine?symbol={sym}"),
}
_FUT_KLINE_CACHE = {}
_FUT_KLINE_TTL = 300


def _agg_fut_kline(rows, period):
    """日K 本地聚合出 周K / 月K / 年K（首开、末收、最高、最低、量求和）。

    商品期货只有日线源，小时级（4H/6H/8H）与分时暂不支持 —— 返回空列表，
    由调用方给出「不支持」提示，绝不把日线冒充成小时线。
    """
    if period == "day" or not rows:
        return rows
    if period not in ("week", "month", "year"):
        return []
    import datetime as _dt
    buckets, order = {}, []
    for r in rows:
        try:
            y, m, d = (int(x) for x in str(r["d"]).split("-")[:3])
            dt = _dt.date(y, m, d)
        except Exception:
            continue
        if period == "week":
            key = dt.isocalendar()[:2]
        elif period == "month":
            key = (dt.year, dt.month)
        else:
            key = (dt.year,)
        b = buckets.get(key)
        if b is None:
            buckets[key] = dict(r)
            order.append(key)
        else:
            b["d"] = r["d"]
            b["h"] = max(b["h"], r["h"])
            b["l"] = min(b["l"], r["l"])
            b["c"] = r["c"]
            b["v"] = (b.get("v") or 0) + (r.get("v") or 0)
    return [buckets[k] for k in order]


def get_kline_sina_futures(code, period="day", count=180):
    """商品期货日K（外盘 hf_ / 国内 nf_，新浪，国内源）；周/月/年本地聚合。

    外盘历史很长（原油 7600+ 根），只保留末尾 count 根返回，避免响应过大。

    ⚠ 缓存里存的是**全量聚合结果**、按每次请求的 count 切片。
      早先把切片后的结果直接入缓存 —— 一个 count=4 的探测请求会把缓存写成 4 根，
      之后前端 count=180 也只拿到 4 根，K线图只剩几个点。
    """
    low = str(code or "").lower()
    if low.startswith("hf_"):
        base, sym = _FUT_KLINE_URL["hf"], code[3:]
    elif low.startswith("nf_"):
        base, sym = _FUT_KLINE_URL["nf"], code[3:]
    else:
        return None
    # 新浪商品期货只有日线源：小时/分钟周期直接给「不支持」提示（前端显示在无数据浮层里）
    if period not in ("day", "week", "month", "year"):
        return {"ok": False, "type": period, "data": [],
                "note": "商品期货暂无 %s 级别数据（仅支持 日K / 周K / 月K / 年K）" % str(period).upper()}
    key = "%s|%s" % (code, period)
    now = time.time()
    hit = _FUT_KLINE_CACHE.get(key)

    def _pack(rows):
        return {"ok": True, "type": period, "data": rows[-count:], "src": "sina_futures"}

    if hit and now - hit[0] < _FUT_KLINE_TTL:
        return _pack(hit[1])
    stale = hit[1] if hit else None
    try:
        text = fetch(base.replace("{sym}", sym), timeout=10,
                     extra_headers={"Referer": "https://finance.sina.com.cn"})
        m = re.search(r"\((\[.*\])\)", text, re.S)
        raw = json.loads(m.group(1)) if m else None
        if not isinstance(raw, list) or not raw:
            return _pack(stale) if stale else None
    except Exception as e:
        print("[kline-fut] error:", code, e, file=sys.stderr)
        return _pack(stale) if stale else None
    rows = []
    for r in raw:
        try:
            rows.append({
                "d": str(r.get("date") or r.get("d"))[:10],
                "o": float(r.get("open") or r.get("o")),
                "c": float(r.get("close") or r.get("c")),
                "h": float(r.get("high") or r.get("h")),
                "l": float(r.get("low") or r.get("l")),
                "v": float(r.get("volume") or r.get("v") or 0),
            })
        except Exception:
            continue
    rows = _agg_fut_kline(rows, period)
    if not rows:
        return _pack(stale) if stale else None
    if len(_FUT_KLINE_CACHE) > 400:
        _FUT_KLINE_CACHE.clear()
    _FUT_KLINE_CACHE[key] = (now, rows)      # 存全量，返回时再按 count 切
    return _pack(rows)


_YTD_BASES = {}
_YTD_MTIME = 0

def _load_ytd_bases():
    """懒加载 ytd.json，文件变动时自动刷新。"""
    global _YTD_BASES, _YTD_MTIME
    path = os.path.join(BASE, "ytd.json")
    try:
        mtime = os.path.getmtime(path)
        if mtime != _YTD_MTIME:
            with open(path, encoding="utf-8") as f:
                j = json.load(f)
            _YTD_BASES = j.get("bases", {})
            _YTD_MTIME = mtime
    except Exception:
        _YTD_BASES = {}
        _YTD_MTIME = 0

def _ytd_for(code, price):
    if price is None or price == 0:
        return None
    _load_ytd_bases()
    base = _YTD_BASES.get(code)
    if not base:
        return None
    try:
        return round((price - float(base["base"])) / float(base["base"]) * 100, 2)
    except Exception:
        return None


_SECTOR_MAP = {}
_SECTOR_MTIME = 0


def _load_sector_map():
    """懒加载 sectors.json，给行情附加分类。"""
    global _SECTOR_MAP, _SECTOR_MTIME
    path = os.path.join(BASE, "sectors.json")
    try:
        mtime = os.path.getmtime(path)
        if mtime != _SECTOR_MTIME:
            with open(path, encoding="utf-8") as f:
                j = json.load(f)
            _SECTOR_MAP = j.get("sectors", {})
            _SECTOR_MTIME = mtime
    except Exception:
        _SECTOR_MAP = {}
        _SECTOR_MTIME = 0


def _sector_for(code):
    _load_sector_map()
    return _SECTOR_MAP.get(code, {})


# ---------------------------------------------------------------- 宏观/免费实时源（BTC / 黄金 / 标普）
# code 前缀 mm_ 表示走本模块免费实时源，不依赖 TickDB（TickDB 免费版限流且需 Key）。
# 全部使用国内数据源：BTC/黄金 -> 新浪财经期货(hf_BTC/hf_GC)；标普500 -> 东方财富全球指数(100.SPX)。
MM_SOURCES = {
    "mmbtc": ("sina_hf", "hf_BTC"),   # 比特币期货（新浪，国内）
    "mmxau": ("sina_hf", "hf_GC"),    # COMEX 纽约黄金期货（新浪，国内）
    "mmspx": ("em_index", "100.SPX"), # 标普500（东方财富全球指数，国内）
}
MM_NAMES = {"mmbtc": "比特币", "mmxau": "现货黄金", "mmspx": "标普500"}
MM_MARKETS = {"mmbtc": "crypto", "mmxau": "metal", "mmspx": "index"}


def _mm_quote(code, price, prev, chg, pct, name, market):
    return {
        "code": code, "name": name, "symbol": "", "market": market,
        "currency": "USD",
        "price": price, "prevClose": prev, "open": None, "high": None, "low": None,
        "change": chg, "changePct": pct,
        "volume": None, "amount": None, "turnover": None,
        "pe": None, "pb": None, "mktcap": None, "amplitude": None,
        "ytd": None, "category": "", "sector": "", "industry": "",
        "time": int(time.time()), "bids": [], "asks": [],
    }


def _fetch_macromicro_quotes(codes):
    """mm_ 前缀品种 -> 国内免费实时源。返回与腾讯/TickDB 对齐的 quote 列表。"""
    out = []
    groups = {}
    for c in codes:
        low = c.lower()
        src, sym = MM_SOURCES.get(low, (None, None))
        if src:
            groups.setdefault(src, {})[c] = sym

    # 新浪财经期货（BTC / 黄金）：hf_BTC / hf_GC，国内源
    if "sina_hf" in groups:
        syms = list(groups["sina_hf"].values())
        url = "https://hq.sinajs.cn/list=" + ",".join(syms)
        try:
            req = urllib.request.Request(
                url, headers={**UA, "Referer": "https://finance.sina.com.cn/"}
            )
            with urllib.request.urlopen(req, timeout=8) as r:
                text = r.read().decode("gbk", "replace")
            for line in text.split(";"):
                if "hq_str_" not in line:
                    continue
                m = re.match(r'.*hq_str_(\w+)="([^"]*)"', line)
                if not m:
                    continue
                sym = m.group(1)
                parts = m.group(2).split(",")
                if len(parts) < 8:
                    continue
                try:
                    price = float(parts[0])
                    prev = float(parts[7])
                except ValueError:
                    continue
                chg = price - prev
                pct = (chg / prev * 100.0) if prev else None
                code = next((c for c, s in groups["sina_hf"].items() if s == sym), None)
                if code:
                    out.append(_mm_quote(
                        code, price, prev, chg, pct,
                        MM_NAMES.get(code.lower(), ""), MM_MARKETS.get(code.lower(), "crypto")))
        except Exception as e:
            print("[mm] sina error:", e, file=sys.stderr)

    # 东方财富全球指数（标普500 等）：国内源
    if "em_index" in groups:
        for c, secid in groups["em_index"].items():
            try:
                url = ("https://push2.eastmoney.com/api/qt/stock/get?secid=%s"
                       "&fields=f43,f57,f58,f60,f169,f170") % secid
                j = fetch_json(url, timeout=8, pool=False)
                d = (j or {}).get("data")
                if not d:
                    continue
                price = (d.get("f43") or 0) / 100.0
                prev = (d.get("f60") or 0) / 100.0
                chg = (d.get("f169") or 0) / 100.0
                pct = (d.get("f170") or 0) / 100.0
                out.append(_mm_quote(
                    c, price, prev, chg, pct,
                    MM_NAMES.get(c.lower(), ""), MM_MARKETS.get(c.lower(), "index")))
            except Exception as e:
                print("[mm] em_index error:", e, file=sys.stderr)
    return out


def _norm_quote_code(c):
    """把自选里的代码归一化成带前缀的行情码（hk00700 / usAAPL / sh600519）。
    hf_（外盘期货）/ nf_（国内商品期货）/ idx_/mm 等已是完整内部代码，跳过归一化避免被改坏。"""
    if not c:
        return c
    low = c.lower()
    if low.startswith(("hf_", "nf_", "idx_", "mm", "fx_")):
        return c
    try:
        n = normalize_code(c)
        return n or c
    except Exception:
        return c


def _quotes_fetch_raw(codes):
    """直接抓取行情（无缓存），按数据源分组并发。codes 需已归一化。"""
    if not codes:
        return []

    # 海外期货（hf_ 前缀）走新浪财经；国内商品期货（nf_ 前缀）走新浪财经；
    # idx_ 全球指数走 investing.com；mm_ 宏观免费源单独走；其余走腾讯
    idx_codes = [c for c in codes if c.lower().startswith("idx_")]
    mm_codes = [c for c in codes if c.lower().startswith("mm")]
    fx_codes = [c for c in codes if c.lower().startswith("fx_")]
    regular = [c for c in codes if not c.lower().startswith(("hf_", "nf_", "idx_", "mm", "fx_"))]
    futures = [c for c in codes if c.lower().startswith("hf_")]
    cn_futures = [c for c in codes if c.lower().startswith("nf_")]

    result = []

    # 常规标的：分批（每批 60 个，避免 URL 过长），多批并发抓取
    # TickDB 启用时，美股/港股/新品种优先走 TickDB，A股保留腾讯；TickDB 单只失败回落腾讯
    if regular:
        if TICKDB_API_KEY:
            td_codes = [c for c in regular if _tickdb_eligible(c)]
            tx_codes = [c for c in regular if c not in set(td_codes)]
        else:
            td_codes, tx_codes = [], regular
        if tx_codes:
            batches = [tx_codes[i:i + 60] for i in range(0, len(tx_codes), 60)]
            if len(batches) == 1:
                result.extend(_fetch_quote_batch(batches[0]))
            else:
                for part in _POOL.map(_fetch_quote_batch, batches):
                    result.extend(part)
        if td_codes:
            td = _fetch_tickdb_ticker(td_codes)
            for c in td_codes:
                if c in td:
                    result.append(td[c])
                else:
                    result.extend(_fetch_quote_batch([c]))

    # 海外期货
    if futures:
        batches = [futures[i:i + 60] for i in range(0, len(futures), 60)]
        if len(batches) == 1:
            result.extend(_fetch_sina_futures_batch(batches[0]))
        else:
            for part in _POOL.map(_fetch_sina_futures_batch, batches):
                result.extend(part)

    # 国内商品期货（新浪 nf_，批量 25 个一批更稳）
    if cn_futures:
        batches = [cn_futures[i:i + 25] for i in range(0, len(cn_futures), 25)]
        if len(batches) == 1:
            result.extend(_fetch_sina_nf_batch(batches[0]))
        else:
            for part in _POOL.map(_fetch_sina_nf_batch, batches):
                result.extend(part)

    # 外汇 / 美元指数（新浪裸代码）
    if fx_codes:
        result.extend(_fetch_sina_fx_batch(fx_codes))

    # 全球指数（investing.com 世界指数）
    if idx_codes:
        world = get_world_indices()
        for c in idx_codes:
            slug = _WORLD_INDEX_MAP.get(c)
            if slug and slug in world:
                result.append(_idx_quote(c, world[slug]))

    # 宏观免费源（BTC / 黄金 / 标普），替代 TickDB 新品种
    if mm_codes:
        result.extend(_fetch_macromicro_quotes(mm_codes))

    return result


def _quote_refresh_async(codes):
    """后台刷新陈旧行情（「先旧后新」），失败做节流避免打爆慢源。"""
    now = time.time()
    with _QUOTE_LOCK:
        todo = [c for c in codes
                if c not in _QUOTE_BG_BUSY and (now - _QUOTE_FAIL_TS.get(c, 0)) > QUOTE_REFRESH_GAP]
        if not todo:
            return
        _QUOTE_BG_BUSY.update(todo)

    def _run():
        try:
            res = _quotes_fetch_raw(todo)
            got = set()
            now2 = time.time()
            with _QUOTE_LOCK:
                for q in res or []:
                    c = (q or {}).get("code")
                    if c:
                        _QUOTE_ITEM_CACHE[c] = (now2, q)
                        got.add(c)
                        _QUOTE_FAIL_TS.pop(c, None)
                for c in todo:
                    if c not in got:
                        _QUOTE_FAIL_TS[c] = now2
        except Exception as e:
            print("[quotes-bg] error:", e, file=sys.stderr)
        finally:
            with _QUOTE_LOCK:
                for c in todo:
                    _QUOTE_BG_BUSY.discard(c)

    threading.Thread(target=_run, daemon=True).start()


def get_quotes(codes, use_cache=True):
    """行情查询（对外主入口）。

    缓存策略（v2，按单只代码）：
      * 新鲜（<= QUOTE_TTL）：直接返回，毫秒级；
      * 陈旧（<= QUOTE_STALE）：**先返回旧值**，同时后台线程刷新 → 前端永不等待慢源；
      * 取不到（负缓存内）：静默跳过，不再反复撞超时的慢源（BTC/黄金/标普 等）。
    """
    if not codes:
        return []
    codes = [_norm_quote_code(c) for c in codes]
    if not use_cache:
        return _quotes_fetch_raw(codes)

    now = time.time()
    out, need, stale = {}, [], []
    with _QUOTE_LOCK:
        for c in codes:
            hit = _QUOTE_ITEM_CACHE.get(c)
            if hit is None:
                need.append(c)
                continue
            ts, q = hit
            age = now - ts
            if q is None:
                if age < QUOTE_NEG_TTL:
                    continue            # 负缓存期：静默跳过
                need.append(c)
                continue
            if age <= QUOTE_TTL:
                out[c] = q
            elif age <= QUOTE_STALE:
                out[c] = q
                stale.append(c)
            else:
                need.append(c)

    if stale:
        _quote_refresh_async(stale)      # 先旧后新：不阻塞本次返回

    if need:
        try:
            res = _quotes_fetch_raw(need)
        except Exception as e:
            print("[quotes] fetch error:", e, file=sys.stderr)
            res = []
        got = set()
        now2 = time.time()
        with _QUOTE_LOCK:
            for q in res or []:
                c = (q or {}).get("code")
                if c:
                    _QUOTE_ITEM_CACHE[c] = (now2, q)
                    out[c] = q
                    got.add(c)
            for c in need:
                if c not in got:
                    _QUOTE_ITEM_CACHE[c] = (now2, None)   # 负缓存
            if len(_QUOTE_ITEM_CACHE) > 5000:
                for k, _ in sorted(_QUOTE_ITEM_CACHE.items(), key=lambda kv: kv[1][0])[:2000]:
                    _QUOTE_ITEM_CACHE.pop(k, None)
                    _QUOTE_FAIL_TS.pop(k, None)

    return [out[c] for c in codes if c in out]


# ---------------------------------------------------------------- K线

def us_full_code(code):
    """usAAPL -> usAAPL.OQ （K线接口需要带交易所后缀）"""
    low = code.lower()
    if "." in code:
        return code
    if low in _US_SYMBOL_CACHE:
        return _US_SYMBOL_CACHE[low]
    try:
        text = fetch(QUOTE_API + code)
        m = re.match(r'v_([\w.\-]+)="(.*)"', text.strip().split(";")[0])
        if m:
            sym = m.group(2).split("~")[2]
            if sym and "." in sym:
                full = "us" + sym
                _US_SYMBOL_CACHE[low] = full
                return full
    except Exception:
        pass
    return code


def get_minute(code):
    """分时数据"""
    market = classify(code)
    req_code = us_full_code(code) if market == "us" else code
    try:
        j = fetch_json(MINUTE_API + req_code)
    except Exception as e:
        return {"ok": False, "error": str(e), "type": "minute", "data": []}
    d = (j.get("data") or {}).get(req_code) or {}
    inner = (d.get("data") or {})
    rows = inner.get("data") or []
    prev_close = None
    try:
        qt = (d.get("qt") or {}).get(req_code) or []
        if len(qt) > 4:
            prev_close = float(qt[4])
    except Exception:
        prev_close = None
    out = []
    for r in rows:
        parts = str(r).split()
        if len(parts) < 3:
            continue
        try:
            t = parts[0]
            out.append({
                "t": t[:2] + ":" + t[2:],
                "p": float(parts[1]),
                "v": float(parts[2]),
            })
        except Exception:
            continue
    return {"ok": True, "type": "minute", "prevClose": prev_close,
            "date": inner.get("date", ""), "data": out}




# ---------------------------------------------------------------- TickDB 接入层

def _fnum(v):
    """把 TickDB 的字符串数值字段安全地转成 float。"""
    if v is None or v == "":
        return None
    try:
        return float(v)
    except Exception:
        return None


def _code_to_tickdb(code):
    """内部代码 -> TickDB symbol。
    usAAPL->AAPL.US, hk00700->700.HK, sh600519->600519.SH,
    crypto/fx/metal/index 新品种直接用原 code（BTCUSDT/XAUUSD/GBPUSD/SPX）。
    """
    c = (code or "").strip()
    if not c:
        return ""
    low = c.lower()
    if low.startswith("us"):
        return c[2:].upper() + ".US"
    if low.startswith("hk"):
        return c[2:].lstrip("0") + ".HK"      # 00700 -> 700.HK
    if low.startswith("sh"):
        return c[2:] + ".SH"
    if low.startswith("sz"):
        return c[2:] + ".SZ"
    return c.upper()                          # 新品种：TickDB 原生 symbol


def _tickdb_eligible(code):
    """该标的是否优先走 TickDB。

    仅腾讯覆盖不到的新品种（crypto/fx/metal/index 等）走 TickDB；
    美股/港股/A股/ETF 回落腾讯（腾讯对这些支持成熟、快、无免费限流）。
    原因：TickDB 免费版限流 30 次/分，把 470+ 只美股/港股每 3 秒拼成单个
    URL 打过去会直接 400 Bad Request 且拖垮整体刷新；这些品种腾讯本来就有。
    """
    low = (code or "").lower()
    if low.startswith(("us", "hk", "sh", "sz", "bj")):
        return False                          # 美股/港股/A股/北交所回落腾讯
    return True                               # crypto/fx/metal/index 新品种走 TickDB


_TICKDB_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
               "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")

def _tickdb_get(url):
    """带浏览器 UA 的 TickDB GET（Cloudflare 会拦无 UA 的请求 -> 403/1010）。
    免费版限流 30次/分，遇 429 退避重试一次。"""
    hdr = {"X-API-Key": TICKDB_API_KEY, "Accept": "application/json", "User-Agent": _TICKDB_UA}
    last_err = None
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers=hdr)
            with urllib.request.urlopen(req, timeout=12) as r:
                return json.loads(r.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code == 429 and attempt == 0:
                time.sleep(2)
                continue
            raise
    raise last_err


def _fetch_tickdb_ticker(codes):
    """TickDB 实时行情 -> {code: quote_dict}（结构与 parse_quote_line 对齐）。
    无 Key 或请求失败返回空 dict，由调用方回落腾讯。"""
    if not TICKDB_API_KEY or not codes:
        return {}
    sym2code = {}
    for c in codes:
        sym2code[_code_to_tickdb(c)] = c
    url = TICKDB_BASE + "/v1/market/ticker?symbols=" + ",".join(sym2code.keys())
    try:
        j = _tickdb_get(url)
    except Exception as e:
        print("[tickdb] ticker error:", e, file=sys.stderr)
        return {}
    if not isinstance(j, dict) or j.get("code") != 0:
        return {}
    out = {}
    for it in (j.get("data") or []):
        sym = (it.get("symbol") or "").upper()
        code = sym2code.get(sym)
        if not code:
            code = next((v for k, v in sym2code.items() if v.upper() == sym), None)
        if not code:
            continue
        last = _fnum(it.get("last_price"))
        if last is None:
            continue
        chg = _fnum(it.get("price_change_24h"))
        pct = _fnum(it.get("price_change_percent_24h"))
        high = _fnum(it.get("high_24h"))
        low = _fnum(it.get("low_24h"))
        vol = _fnum(it.get("volume_24h"))
        name = it.get("name") or _wl_name(code) or code
        market = _wl_market(code) or classify(code, name)
        currency = "USD" if market in ("us", "crypto", "fx", "metal", "index") else ("HKD" if market == "hk" else "CNY")
        bids, asks = [], []
        bp = _fnum(it.get("bid_price"))
        ap = _fnum(it.get("ask_price"))
        if bp is not None:
            bids.append({"price": bp, "vol": ""})
        if ap is not None:
            asks.append({"price": ap, "vol": ""})
        ytd = _ytd_for(code, last)
        sec = _sector_for(code)
        out[code] = {
            "code": code, "name": name, "symbol": sym, "market": market, "currency": currency,
            "price": last, "prevClose": None, "open": None, "high": high, "low": low,
            "change": chg, "changePct": pct,
            "volume": vol, "amount": None, "turnover": None,
            "pe": None, "pb": None, "mktcap": None, "amplitude": None,
            "ytd": ytd, "category": sec.get("category", ""), "sector": sec.get("sector", ""),
            "industry": sec.get("industry", ""), "time": None, "bids": bids, "asks": asks,
        }
    return out


def _fetch_tickdb_kline(code, period, count=160):
    """TickDB 历史 K线 -> {ok,type,data:[{d,o,h,l,c,v}]}（与 get_kline 对齐）。
    period 仅支持 day/week/month/4h；其余（6h/8h/minute）由调用方回落。"""
    if not TICKDB_API_KEY:
        return None
    sym = _code_to_tickdb(code)
    interval = {"day": "1d", "week": "1w", "month": "1M", "4h": "4h"}.get(period)
    if not interval:
        return None
    url = "%s/v1/market/kline?symbol=%s&interval=%s&limit=%d" % (
        TICKDB_BASE, urllib.parse.quote(sym), interval, max(count, 200))
    try:
        j = _tickdb_get(url)
    except Exception as e:
        print("[tickdb] kline error:", e, file=sys.stderr)
        return None
    if not isinstance(j, dict) or j.get("code") != 0:
        return None
    bars = (j.get("data") or {}).get("klines") or []
    out = []
    from datetime import datetime
    for b in bars:
        try:
            ts = b.get("time")
            if ts is None:
                continue
            d = datetime.fromtimestamp(int(ts) / 1000).strftime("%Y-%m-%d")
            out.append({
                "d": d,
                "o": float(b.get("open")),
                "h": float(b.get("high")),
                "l": float(b.get("low")),
                "c": float(b.get("close")),
                "v": float(b.get("volume") or 0),
            })
        except Exception:
            continue
    if not out:
        return None
    if len(out) > count:
        out = out[-count:]
    return {"ok": True, "type": period, "data": out}


def _fetch_json_with_gzip(url, timeout=12, headers=None):
    """请求可能返回 gzip 的 JSON 接口并自动解压。"""
    h = dict(UA)
    if headers:
        h.update(headers)
    req = urllib.request.Request(url, headers=h)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    # 尝试 gzip 解压，失败则视为普通文本
    try:
        text = gzip.decompress(raw).decode("utf-8", errors="replace")
    except Exception:
        text = raw.decode("utf-8", errors="replace")
    return json.loads(text)


def _code_to_eastmoney(code):
    """把内部代码映射成东方财富 PC_HSF10 的 code 参数。"""
    c = (code or "").lower()
    if c.startswith("sh"):
        return "SH" + c[2:]
    if c.startswith("sz"):
        return "SZ" + c[2:]
    if c.startswith("bj"):
        return "BJ" + c[2:]
    if c.startswith("hk"):
        return "HK" + c[2:]
    return c.upper()


def _get_eastmoney_profile(code):
    """东方财富 A 股公司资料（基本资料 / 公司简介）。"""
    ec = _code_to_eastmoney(code)
    url = (
        "https://emweb.securities.eastmoney.com/PC_HSF10/CompanySurvey/"
        "CompanySurveyAjax?code=" + ec
    )
    try:
        j = _fetch_json_with_gzip(
            url, timeout=12,
            headers={"Referer": "https://emweb.securities.eastmoney.com/"}
        )
        jb = j.get("jbzl", {})
        # 经营范围优先，没有则取公司简介
        summary = (jb.get("jyfw") or jb.get("zyyw") or jb.get("gsjj") or "").strip()
        return {
            "code": code,
            "name": jb.get("gsmc") or "",
            "sector": "",
            "industry": jb.get("sshy") or "",
            "employees": None,
            "country": "中国",
            "website": jb.get("gswz") or "",
            "summary": summary,
        }
    except Exception:
        return None


def get_profile(code):
    """聚合多个数据源获取公司简介，优先返回最完整的。"""
    if not code:
        return None
    market = classify(code, _wl_name(code))

    # 指数 / ETF 基金：没有公司档案，直接返回结构化提示（避免回退成 error）
    if market in ("etf", "index"):
        label = "指数" if market == "index" else "指数 / ETF 基金"
        desc = ""
        name = ""
        if market == "etf":
            ep = _get_eastmoney_profile(code)
            if ep:
                name = ep.get("name") or ""
                parts = []
                if ep.get("industry"):
                    parts.append("跟踪：" + ep["industry"])
                if ep.get("summary"):
                    parts.append(ep["summary"])
                desc = "；".join(parts)
        return {
            "code": code,
            "name": name,
            "type": market,
            "note": label + "，无公司档案",
            "summary": desc,
        }

    # 仅使用国内数据源（已移除 Yahoo / Wikipedia 等境外接口）
    # 1) 东方财富公司资料（A股/ETF/指数；港股/美股可能缺，国内）
    ep = _get_eastmoney_profile(code)
    if ep and ep.get("summary"):
        return ep

    # 2) 美股/港股：国内源可能缺公司简介，优雅返回名称占位（不再走境外 Wikipedia/Yahoo）
    if market in ("us", "hk"):
        return {
            "code": code,
            "name": (ep or {}).get("name") or "",
            "sector": "",
            "industry": "",
            "employees": None,
            "country": "",
            "website": "",
            "summary": "该海外标的暂无中文公司简介（已切换国内数据源）。",
        }

    # 3) 兜底
    if ep:
        return ep
    return {"code": code, "error": "公司简介暂不可用"}


_HOUR_MULTIPLIER = {"h4": 4, "h6": 6, "h8": 8}


def _em_dt_to_ts(s):
    """东方财富 K 线时间戳（'YYYY-MM-DD HH:MM'）转 epoch 秒。"""
    try:
        return time.mktime(time.strptime(s, "%Y-%m-%d %H:%M"))
    except Exception:
        try:
            return time.mktime(time.strptime(s, "%Y-%m-%d"))
        except Exception:
            return 0


def _yahoo_symbol(code):
    """内部代码 -> Yahoo Finance 符号（用于 4H/6H/8H 小时线全市场覆盖）。"""
    c = (code or "").strip()
    low = c.lower()
    OV = {
        "usinx": "^GSPC", "usixic": "^IXIC", "usdji": "^DJI", "usndx": "^NDX",
        "hkhsi": "^HSI", "hkhscei": "^HSCE",
        "fx_diniw": "DX-Y.NYB",
        "mmbtc": "BTC-USD", "mmxau": "GC=F", "mmspx": "^GSPC",
        "hf_gc": "GC=F", "hf_si": "SI=F", "hf_cl": "CL=F", "hf_ng": "NG=F",
        "hf_hg": "HG=F", "hf_nq": "NQ=F", "hf_es": "ES=F", "hf_ym": "YM=F",
        "hf_oil": "BZ=F", "hf_pl": "PL=F", "hf_pa": "PA=F",
        "idx_n225": "^N225", "idx_kospi": "^KS11", "idx_twii": "^TWII",
        "idx_sti": "^STI", "idx_asx200": "^AXJO", "idx_sensex": "^BSESN",
        "idx_ftse": "^FTSE", "idx_dax": "^GDAXI", "idx_cac": "^FCHI",
        "idx_stoxx50e": "^STOXX50E", "idx_tsx": "^GSPTSE", "idx_ibov": "^BVSP",
        "idx_mxx": "^MXX", "idx_merval": "^MERV",
    }
    if low in OV:
        return OV[low]
    if low.startswith("us"):
        sym = c[2:].split(".")[0].upper()
        # BRK.B 类代码转成 Yahoo 所需的 BRK-B
        if "." in c[2:]:
            rest = c[2:]
            base, suf = rest.split(".", 1)
            if suf.upper() in ("A", "B", "C"):
                sym = base.upper() + "-" + suf.upper()
        return sym
    if low.startswith("hk"):
        num = c[2:].lstrip("0") or "0"
        return num.zfill(4) + ".HK"
    if low.startswith("sh"):
        return c[2:] + ".SS"
    if low.startswith("sz") or low.startswith("bj"):
        return c[2:] + ".SZ"
    return None


def _agg_hourly_bars(bars, mult, count):
    """将 60 分钟柱按 mult 小时窗口聚合成 4H/6H/8H K 线。"""
    if len(bars) < 2:
        return None
    out = []
    cur = None
    window = mult * 3600
    for b in bars:
        w = (int(b["t"]) // window) * window
        if cur is None or cur["d"] != w:
            if cur is not None:
                out.append(cur)
            cur = {"d": w, "o": b["o"], "h": b["h"], "l": b["l"], "c": b["c"], "v": b["v"]}
        else:
            cur["h"] = max(cur["h"], b["h"])
            cur["l"] = min(cur["l"], b["l"])
            cur["c"] = b["c"]
            cur["v"] += b["v"]
    if cur is not None:
        out.append(cur)
    out.sort(key=lambda x: x["d"])
    if len(out) > count:
        out = out[-count:]
    return out


def _get_kline_yahoo_hourly(code, period, count=160):
    """通过 Yahoo Finance v8 60m K 线聚合出 4H/6H/8H（覆盖美股/港股/A股/全球指数/外盘期货）。"""
    mult = _HOUR_MULTIPLIER.get(period)
    if mult is None:
        return None
    ysym = _yahoo_symbol(code)
    if not ysym:
        return None
    for rng in ("1y", "6mo"):
        url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?interval=60m&range=%s" % (
            urllib.parse.quote(ysym, safe=""), rng
        )
        try:
            j = fetch_json(url, timeout=10, pool=False)
            res = ((j.get("chart") or {}).get("result") or [None])[0]
            if not res:
                continue
            ts = res.get("timestamp") or []
            q = ((res.get("indicators") or {}).get("quote") or [{}])[0]
            opens = q.get("open") or []
            highs = q.get("high") or []
            lows = q.get("low") or []
            closes = q.get("close") or []
            vols = q.get("volume") or []
            bars = []
            for i, t_val in enumerate(ts):
                if t_val is None:
                    continue
                o = opens[i] if i < len(opens) else None
                h = highs[i] if i < len(highs) else None
                l = lows[i] if i < len(lows) else None
                c_val = closes[i] if i < len(closes) else None
                if None in (o, h, l, c_val):
                    continue
                v = vols[i] if i < len(vols) and vols[i] is not None else 0.0
                bars.append({"t": int(t_val), "o": float(o), "h": float(h), "l": float(l), "c": float(c_val), "v": float(v)})
            out = _agg_hourly_bars(bars, mult, count)
            if out:
                return {"ok": True, "type": period, "data": out, "src": "yahoo"}
        except Exception as e:
            print("[kline-yahoo-hourly] error:", code, ysym, period, e, file=sys.stderr)
    return None


def get_kline_hourly(code, period, count=160):
    """多源小时线（4H/6H/8H）：
    - A股/ETF/沪深指数：优先东财 60m，不可达时自动回退 Yahoo 60m；
    - 美股/港股/全球指数/外盘期货/加密货币：直接走 Yahoo Finance v8 60m 聚合。
    """
    mult = _HOUR_MULTIPLIER.get(period)
    if mult is None:
        return None
    secid = _em_secid(code)
    if secid:
        need = count * mult + 80
        url = ("https://push2his.eastmoney.com/api/qt/stock/kline/get"
               "?secid=%s&ut=fa5fd1943c7b386f172d6893dbfba10b"
               "&fields1=f1,f2,f3,f4,f5,f6"
               "&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61"
               "&klt=60&fqt=1&end=20500101&lmt=%d" % (secid, need))
        kl = []
        for _attempt in range(2):
            try:
                j = fetch_json(url, timeout=8, pool=False)
                kl = (j.get("data") or {}).get("klines") or []
                if kl:
                    break
            except Exception as e:
                print("[kline-hourly-em] error:", code, period, e, file=sys.stderr)
        if kl:
            bars = []
            for row in kl:
                p = str(row).split(",")
                if len(p) < 6:
                    continue
                try:
                    bars.append({
                        "t": _em_dt_to_ts(p[0]),
                        "o": float(p[1]), "h": float(p[3]), "l": float(p[2]), "c": float(p[4]),
                        "v": float(p[5]),
                    })
                except Exception:
                    continue
            out = _agg_hourly_bars(bars, mult, count)
            if out:
                return {"ok": True, "type": period, "data": out, "src": "em"}
    # 美股/港股/全球指数/期货 或 东财失败时：自动走 Yahoo Finance 60m
    yh = _get_kline_yahoo_hourly(code, period, count)
    if yh:
        return yh
    return None


# ---------------------------------------------------------------- K线缓存
# 内存缓存：避免重复点击 / 切换标的时反复请求腾讯，显著降低 K 线打开延迟。
# 腾讯接口单次虽已带连接池优化（~40ms），但无缓存时每次点不同标的都现拉，
# 叠加 openKl 中 detectBackend 拉行情 + loadKl 拉 K 线串行两次请求，感知偏慢。
_KL_CACHE = {}  # key: (code, period, count) -> (timestamp, result)


def _kl_ttl(period):
    """不同周期的缓存生存时间（秒）。

    v2 调整：分时线由「不缓存」改为 **10 秒短缓存** —— 上游分时接口冷抓要 3.4 秒，
    而分时本身是分钟级数据，延迟 10 秒完全不影响观感；配合「先旧后新」（过期先返回
    旧值再后台刷新），图表轮询从 3.4s/次降到毫秒级。
    """
    if period in ("day", "week", "month", "year"):
        return 180
    if period in ("h4", "h6", "h8"):
        return 120
    return 10  # minute / 分时


# K线「先旧后新」可返回的最大陈旧时间（秒）：超过则同步重抓
_KL_STALE_MAX = 600
_KL_BG_BUSY = set()
_KL_LOCK = threading.Lock()
_KL_FAIL_TS = {}            # key -> 上次抓取失败时间：失败后短时间内不再重试，避免每次卡满超时
_KL_FAIL_TTL = 30           # 秒


def _kl_refresh_async(code, period, count, key):
    """后台刷新 K 线缓存（先旧后新），避免图表轮询时阻塞。"""
    with _KL_LOCK:
        if key in _KL_BG_BUSY:
            return
        _KL_BG_BUSY.add(key)

    def _run():
        try:
            res = get_kline(code, period, count)
            if res and res.get("ok"):
                if len(_KL_CACHE) > 2000:
                    _KL_CACHE.clear()
                _KL_CACHE[key] = (time.time(), res)
        except Exception as e:
            print("[kline-bg] error:", key, e, file=sys.stderr)
        finally:
            with _KL_LOCK:
                _KL_BG_BUSY.discard(key)

    threading.Thread(target=_run, daemon=True).start()



def _em_secid(code):
    """A股/ETF/沪深指数 -> 东方财富 secid；不支持的（美股/港股/海外指数）返回 None 走回退。"""
    c = (code or "").lower()
    if c.startswith("sh"):
        return "1." + code[2:]
    if c.startswith("sz") or c.startswith("bj"):
        return "0." + code[2:]
    return None


def get_kline_em(code, period="day", count=160):
    """东方财富 K 线（A股/ETF/沪深指数）。比腾讯快约 10 倍（~0.2s vs ~2s）。"""
    secid = _em_secid(code)
    if not secid:
        return None
    klt = {"day": "101", "week": "102", "month": "103"}.get(period, "101")
    url = ("https://push2his.eastmoney.com/api/qt/stock/kline/get"
           "?secid=%s&ut=fa5fd1943c7b386f172d6893dbfba10b"
           "&fields1=f1,f2,f3,f4,f5,f6"
           "&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61"
           "&klt=%s&fqt=1&end=20500101&lmt=%d" % (secid, klt, count))
    kl = []
    last_err = None
    for _attempt in range(3):   # 东财对并发/特定标的偶发 RESET，多试几次提升成功率
        try:
            j = fetch_json(url, timeout=10, pool=False)
            kl = (j.get("data") or {}).get("klines") or []
            if kl:
                break
        except Exception as e:
            last_err = e
            if _attempt < 2:
                time.sleep(0.2)
    if not kl:
        if last_err is not None:
            print("[kline-em] error:", code, period, last_err, file=sys.stderr)
        return None
    out = []
    for row in kl:
        p = str(row).split(",")
        if len(p) < 6:
            continue
        try:
            out.append({"d": p[0], "o": float(p[1]), "c": float(p[2]),
                        "h": float(p[3]), "l": float(p[4]), "v": float(p[5])})
        except Exception:
            continue
    if out:
        return {"ok": True, "type": period, "data": out, "src": "em"}
    return None


# ---------------------------------------------------------------- 同花顺 K线（国内源）
# 免费接口：http://d.10jqka.com.cn/v4/line/{market}_{code}/{period}/last.js
# 需带 Referer，否则返回空；period: 01=日 02=周（月线该接口 404，回退东方财富/腾讯）。
_TH_PERIOD = {"day": "01", "week": "02"}
_TH_REFERER = "http://stockpage.10jqka.com.cn/%s/"


def _th_code(code):
    """内部代码 -> 同花顺 market_code（仅 A股/ETF；指数/港股/美股不支持）。"""
    c = (code or "").lower()
    if c.startswith("sh"):
        return "hs_" + code[2:]
    if c.startswith("sz") or c.startswith("bj"):
        return "sz_" + code[2:]
    return None


def get_kline_th(code, period="day", count=160):
    """同花顺 K 线（A股/ETF 日/周线，国内源）。
    返回 {ok,type,data:[{d,o,c,h,l,v}],src} 与既有结构一致；不支持/失败返回 None。
    注意：同花顺原始日期为 YYYYMMDD，需转成 YYYY-MM-DD 才能被 LightweightCharts 识别。
    """
    thc = _th_code(code)
    pp = _TH_PERIOD.get(period)
    if not thc or not pp:
        return None
    url = "http://d.10jqka.com.cn/v4/line/%s/%s/last.js?_var=kline_dayqfq" % (thc, pp)
    try:
        req = urllib.request.Request(url, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
            "Referer": _TH_REFERER % code[2:],
        })
        with urllib.request.urlopen(req, timeout=8) as r:
            t = r.read().decode("utf-8", errors="replace")
        m = re.match(r"^[^(]*\((.*)\)\s*;?\s*$", t, re.S)
        if not m:
            return None
        d = json.loads(m.group(1))
        data = d.get("data") or ""
        out = []
        for row in data.split(";"):
            if not row:
                continue
            p = row.split(",")
            if len(p) < 5:
                continue
            try:
                raw_d = p[0]
                # 同花顺日期：YYYYMMDD -> YYYY-MM-DD（LightweightCharts 要求）
                if len(raw_d) == 8 and raw_d.isdigit():
                    d_str = "%s-%s-%s" % (raw_d[:4], raw_d[4:6], raw_d[6:])
                else:
                    d_str = raw_d
                out.append({
                    "d": d_str,
                    "o": float(p[1]), "h": float(p[2]), "l": float(p[3]), "c": float(p[4]),
                    "v": float(p[5]) if len(p) > 5 and p[5] not in ("", None) else 0.0,
                })
            except Exception:
                continue
        if out:
            return {"ok": True, "type": period, "data": out[-count:], "src": "ths"}
    except Exception as e:
        print("[kline-th] error:", code, period, e, file=sys.stderr)
    return None


def get_kline_futu(code, period="day", count=160):
    """富途 OpenAPI K线（需 OpenD 网关 + futu SDK）。

    富途代码格式: SH.600519 / SZ.000001 / HK.00700 / US.AAPL
    返回结构与现有 K线一致: {ok, type, data:[{d,o,c,h,l,v}], src:'futu'}
    未安装 futu SDK 或 OpenD 未运行时返回 None，上层自动回退。
    """
    if not _FUTU_ENABLED:
        return None
    try:
        import futu  # noqa: F401  延迟导入，未安装时走回退
    except Exception:
        return None
    futu_code = _to_futu_code(code)
    if not futu_code:
        return None
    ktype_map = {"day": futu.KLType.K_DAY, "week": futu.KLType.K_WEEK,
                 "month": futu.KLType.K_MONTH}
    ktype = ktype_map.get(period, futu.KLType.K_DAY)
    try:
        from futu import OpenQuoteContext, RET_OK, KLType, AuType, KL_FIELD
        ctx = OpenQuoteContext(host=_FUTU_HOST, port=_FUTU_PORT)
        ret, data, _ = ctx.request_history_kline(
            futu_code, ktype=ktype, autype=AuType.QFQ,
            fields=[KL_FIELD.OPEN, KL_FIELD.CLOSE, KL_FIELD.HIGH, KL_FIELD.LOW, KL_FIELD.VOLUME],
            max_count=count
        )
        ctx.close()
        if ret != RET_OK or data is None or len(data) == 0:
            return None
        out = []
        for _, row in data.iterrows():
            try:
                d = str(row.get("time_key", ""))[:10]
                if len(d) == 8 and d.isdigit():
                    d = "%s-%s-%s" % (d[:4], d[4:6], d[6:])
                out.append({
                    "d": d,
                    "o": float(row.get("open", 0)),
                    "c": float(row.get("close", 0)),
                    "h": float(row.get("high", 0)),
                    "l": float(row.get("low", 0)),
                    "v": float(row.get("volume", 0)),
                })
            except Exception:
                continue
        if out:
            return {"ok": True, "type": period, "data": out[-count:], "src": "futu"}
    except Exception as e:
        print("[kline-futu] error:", code, period, e, file=sys.stderr)
    return None


def _to_futu_code(code):
    """内部代码 -> 富途安全代码。"""
    c = (code or "").lower()
    if c.startswith("sh"):
        return "SH." + c[2:]
    if c.startswith("sz") or c.startswith("bj"):
        return "SZ." + c[2:]
    if c.startswith("hk"):
        return "HK." + c[2:]
    if c.startswith("us"):
        return c[2:].upper() + ".US"
    return None


# ---------------------------------------------------------------- 新浪 K线（国内源，快且稳）
# 实测：A股日K 200ms 级、含成交量；比同花顺(常 502)/腾讯(常 10061、501)可靠得多。
_SINA_SCALE = {"day": 240}


def get_kline_sina(code, period="day", count=180):
    """新浪日K。仅支持 A股/ETF/沪深指数 的日线；返回与其它源一致的格式。"""
    scale = _SINA_SCALE.get(period)
    c = (code or "").lower()
    if not scale or not c.startswith(("sh", "sz", "bj")):
        return None
    url = ("https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/"
           "CN_MarketData.getKLineData?symbol=%s&scale=%d&ma=no&datalen=%d" % (c, scale, count))
    try:
        text = fetch(url, timeout=6)
    except Exception as e:
        print("[kline-sina] error:", code, e, file=sys.stderr)
        return None
    rows = None
    try:
        rows = json.loads(text)
    except Exception:
        try:
            m = re.search(r"(\[.*\])", text, re.S)
            rows = json.loads(m.group(1)) if m else None
        except Exception:
            rows = None
    if not isinstance(rows, list) or not rows:
        return None
    out = []
    for r in rows:
        try:
            out.append({"d": str(r.get("day"))[:10], "o": float(r.get("open")),
                        "c": float(r.get("close")), "h": float(r.get("high")),
                        "l": float(r.get("low")), "v": float(r.get("volume") or 0)})
        except Exception:
            continue
    if out:
        return {"ok": True, "type": period, "data": out, "src": "sina"}
    return None


def get_kline(code, period="day", count=160):
    """日/周/月 K线，以及 4H/6H/8H 小时 K（均为国内源，已移除 Yahoo）。
    优先级：富途(可选,需OpenD) -> 同花顺(A股/ETF 日周) -> 东方财富(A股/ETF/沪深指数) -> 腾讯(全市场兜底)。
    """
    if period == "minute":
        return get_minute(code)
    # 富途优先（仅配置启用时生效，未安装 SDK 自动回退）
    if _FUTU_ENABLED:
        fu = get_kline_futu(code, period, count)
        if fu and fu.get("data"):
            return fu
    # 商品期货（外盘 hf_ / 国内 nf_）：新浪期货日K，周/月/年本地聚合。
    # ⚠ 必须放在「小时周期」分支之前 —— 否则 4H/6H/8H 会先被东财 60min 兜底吞掉，
    #   最后静默退化成日K（type=day），用户点了 4H 却看到日线。
    if str(code).lower().startswith(("hf_", "nf_")):
        fk = get_kline_sina_futures(code, period, count)
        # 有数据、或明确给了提示（如小时周期不支持）：都直接返回，不要再掉进腾讯把 hf_CL 当美股查
        if fk and (fk.get("data") or fk.get("note")):
            return fk
        return {"ok": False, "type": period, "data": [], "note": "商品期货数据暂不可用，请稍后重试"}
    # 外汇/美元指数（fx_）：新浪外汇日K接口已下线（2026-10-14 实测 Service not found），
    # 前端恒以 kcode=usUUP（美元指数ETF）代理取K线；直接请求 fx_ 时给明确提示，不要掉进腾讯把 DINIW 当美股查。
    if str(code).lower().startswith("fx_"):
        return {"ok": False, "type": period, "data": [],
                "note": "外汇/美元指数暂无K线数据源（已用美元指数ETF UUP 代理展示）"}
    if period in _HOUR_MULTIPLIER:
        # 国内源：东方财富 60min 聚合出 4H/6H/8H
        y = get_kline_hourly(code, period, count)
        if y and y.get("data"):
            return y
        # ⚠️ 不要再静默回退日K —— 那会让用户点 8H 却看到日线（伪装成小时线的假数据）。
        #    2026-10-07 实测东财 klt=60 对A股/美股全 RESET，小时线目前整体不可用；
        #    前端已把 4H/6H/8H 置灰，这里返回空数据 + note，让前端提示而不是显示错误周期。
        return {"ok": False, "type": period, "data": [],
                "note": "小时线数据源暂不可用（请稍后重试或切换日K）"}
    # 注：已移除 tickdb.ai（境外源，且高频下 429 限流会拖慢冷点击）作为 K线优先源；
    # 日/周/月 现直接走同花顺/东财/腾讯 国内源，冷点击也更省一个回退跳。
    market = classify(code)
    # 1) A股/ETF 日线：新浪 / 东财 优先（国内 150~200ms、稳定）；
    #    同花顺（常 502）与腾讯（常 10061/501）退到后面兜底 —— 顺序错了会让冷点击白等 7 秒。
    if market in ("a", "etf", "index") and period in ("day", "week"):
        if period == "day":
            sn = get_kline_sina(code, period, count)
            if sn and sn.get("data"):
                return sn
        em0 = get_kline_em(code, period, count)
        if em0 and em0.get("data"):
            return em0
        th = get_kline_th(code, period, count)
        if th:
            return th
    # 2) 腾讯：全市场兜底（指数/港股/美股 日周月；A/ETF 仅日周，因腾讯 K线接口对 A/ETF 月线返回空）。
    #    优先于东财，因东财在本沙箱对并发/特定标的常 RESET，腾讯更可靠，可大幅减少弃请求。
    tx_supported = not (market in ("a", "etf") and period == "month")
    if tx_supported:
        if market == "us":
            req_code = us_full_code(code)
            base = KLINE_US
        elif market == "hk":
            req_code = code
            base = KLINE_HK
        else:
            req_code = code
            base = KLINE_CN
        period = period if period in ("day", "week", "month", "year") else "day"
        url = "%s%s,%s,,,%d,qfq" % (base, req_code, period, count)
        try:
            j = fetch_json(url, timeout=8, pool=False)
        except Exception as e:
            print("[kline] fetch error:", req_code, period, e, file=sys.stderr)
            j = None
        if j is not None:
            d = (j.get("data") or {}).get(req_code) or {}
            rows = d.get("qfq" + period) or d.get(period) or []
            out = []
            for r in rows:
                try:
                    out.append({
                        "d": r[0],
                        "o": float(r[1]),
                        "c": float(r[2]),
                        "h": float(r[3]),
                        "l": float(r[4]),
                        "v": float(r[5]),
                    })
                except Exception:
                    continue
            if out:
                return {"ok": True, "type": period, "data": out}
    # 3) 东方财富：最后兜底（A股/ETF/沪深指数 日/周/月/年）。
    #    小时线(4H/6H/8H)由上层 get_kline_hourly 单独走东财，无替代源。
    if _em_secid(code) and period in ("day", "week", "month", "year"):
        em = get_kline_em(code, period, count)
        if em:
            return em
    return {"ok": False, "error": "no data", "type": period, "data": []}


# ---------------------------------------------------------------- K线缓存后台预热
# 启动后后台并发预取常用标的的 K线并写入 _KL_CACHE，周期性刷新使其在 TTL 内。
# 这样用户点击任意标的/周期时几乎都命中内存缓存，K线秒出
# （实测冷请求 1~4.4s，命中缓存 <30ms）。仅用标准库，线程安全（_KL_CACHE 仅做整体赋值）。
_WARM_INDEXES = [
    "sh000001", "sz399001", "sz399006", "sh000300", "sh000016",
    "sh000905", "sh000688", "sh000852",
]
_WARM_INTERVAL = 60      # 秒，小于最短 TTL(120s 小时线) 以保证持续命中；60s 是为降低对代理的压力
_WARM_WORKERS = 4        # 并发预取线程数：过高会触发上游 10061/502（实测 6 线程时国内源大面积失败）


_WARM_QUOTE_INTERVAL = 8   # 秒：小于 QUOTE_TTL(15s)，保证前端每次轮询都命中新鲜值


def _slow_quote_codes():
    """只预热「慢源」标的：全球指数（东财/investing 快照）+ 宏观 BTC/黄金/标普（新浪期货）+ 主要指数。

    关键教训：不要在这里预热整包 1200 只 —— 那会把本地 Clash 代理压垮
    （实测上游开始 10061 拒绝 / 同花顺 502 / 东财断开，K线也跟着全挂）。
    常规标的（A股/美股）走腾讯批量接口本身就很快，交给前端轮询 + 「先旧后新」即可。
    """
    codes = []
    codes.extend(list(_WORLD_INDEX_MAP.keys()))
    try:
        codes.extend(list(MM_SOURCES.keys()))
    except Exception:
        pass
    codes.extend(_WARM_INDEXES)
    seen, uniq = set(), []
    for c in codes:
        if c and c not in seen:
            seen.add(c)
            uniq.append(c)
    return uniq


def _warm_quote_cache():
    """后台常驻：持续刷新慢源行情（约 30 只），使前端任何一次轮询都命中新鲜值。

    为什么需要：前端每轮把整包（约 1200 只）丢过来，其中 idx_/mm_ 走的是 8 秒超时的慢源。
    旧缓存按「整串代码」存且上限 64 条，被自选表格的 20 多个代码串挤掉后，
    每轮都要重新等慢源 4~11 秒。现在「按单只代码缓存 + 只预热慢源」两招并用。
    """
    time.sleep(4)
    while True:
        try:
            uniq = _slow_quote_codes()
            if uniq:
                get_quotes(uniq)
        except Exception as e:
            print("[warm-quote] error:", e, file=sys.stderr)
        time.sleep(_WARM_QUOTE_INTERVAL)


def _warm_kline_cache():
    """后台预热线程：持续把常用标的各周期 K线写入内存缓存，使点击秒出。

    优先级：境内(A/ETF/港股) + 8 大指数 的日/周线优先预热；月/小时线改为按需拉取：
    A/ETF 月线无稳定国内源（腾讯不支持、东财易 RESET），美股/指数月线走前端可见区预热。
    这样最常被点的境内票 day/week 缓存最早就绪，点击即秒出，同时避免无效请求刷屏日志。
    """
    time.sleep(25)       # 错峰启动：先让行情/财报预热跑起来，避免启动瞬间三重预热把代理打爆
    ex = ThreadPoolExecutor(max_workers=_WARM_WORKERS)
    _NONDAY = ("week",)            # 仅预热日/周（同花顺/腾讯稳定）；月/小时线按需
    while True:
        try:
            domestic = list(_WARM_INDEXES)   # 指数纳入境内优先队列
            try:
                for s in (load_watchlist().get("stocks") or []):
                    c = normalize_code(s.get("code", ""))
                    if not c:
                        continue
                    mk = s.get("market") or classify(c, s.get("name", ""))
                    # 只把 A/ETF/港股 纳入批量预热；指数由 _WARM_INDEXES 单独覆盖（避免 SPX/NDX/DJI 等
                    # 报价型标的一直命中无 K线源、在日志里刷 501/空响应）。
                    if mk in ("a", "etf", "hk"):
                        domestic.append(c)
            except Exception:
                pass
            # 仅预热境内+指数全周期（约百余只），单轮可在 TTL 内跑完；
            # 美股量大，交给前端「可见区预热」按需补齐，避免拖垮整轮与网络。
            jobs = []
            for c in domestic:
                jobs.append((c, "day"))
                for p in _NONDAY:
                    jobs.append((c, p))

            def _one(cp):
                code, period = cp
                try:
                    res = get_kline(code, period, 180)
                    if res and res.get("ok") and res.get("data"):
                        _KL_CACHE[(code, period, 180)] = (time.time(), res)
                except Exception:
                    pass

            list(ex.map(_one, jobs))
        except Exception as e:
            print("[warm] error:", e, file=sys.stderr)
        time.sleep(_WARM_INTERVAL)


# ---------------------------------------------------------------- 市场信号（美股 EMA60/99 金叉 + RSI底背离检测）
# 仅使用标准库，后台每日扫描，结果缓存到文件避免重启丢失。

_MIN_SIGNAL_MKT_CAP = 100           # 100 亿美元
_MAX_SIGNAL_MKT_CAP = 1_000_000     # 100 万亿美元，实际等效于无上限
_SIGNAL_DAY_BARS = 700              # 日线拉取根数（供 EMA60/99 + 高低位分位回看）
_SIGNAL_POS_BARS = 250              # 判定「低位/高位金叉」用的价格区间长度（近 250 根 ≈ 一年）
_EMA_FAST = 60                      # 快线周期
_EMA_SLOW = 99                      # 慢线周期
_EMA_CROSS_LOOKBACK = 10            # 金叉必须发生在最近 N 根内（含当天）
_SIGNAL_POS_LEVEL = 0.68            # 交叉点价格分位 ≤ 68% 记为「低位金叉」（标定：深跌反弹约52-65%，高位回调约71-75%）
_SIGNAL_VERSION = 4                 # ★ 结构变更时 +1：老缓存自动作废重扫
_SIGNAL_MAX_WORKERS = 8             # 并发扫描线程数
_SIGNAL_CACHE_FILE = os.path.join(BASE, "market_signals.json")
_SIGNAL_CACHE = {"t": 0, "data": [], "scanning": False, "scanDoneAt": None}
_SIGNAL_LOCK = threading.Lock()


# ---------- 技术指标 ----------
def _rsi(prices, period=14):
    """计算 RSI，返回与 prices 等长的列表（前 period 项为 None）。"""
    if len(prices) < period + 1:
        return [None] * len(prices)
    gains, losses = [], []
    for i in range(1, len(prices)):
        d = prices[i] - prices[i - 1]
        gains.append(max(d, 0.0))
        losses.append(max(-d, 0.0))
    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    rsi = [None] * (period + 1)
    if avg_loss == 0:
        rsi[-1] = 100.0
    else:
        rsi[-1] = 100.0 - 100.0 / (1.0 + avg_gain / avg_loss)
    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        if avg_loss == 0:
            rsi.append(100.0)
        else:
            rsi.append(100.0 - 100.0 / (1.0 + avg_gain / avg_loss))
    return rsi


def _ema(prices, period):
    """指数移动平均，返回与 prices 等长的列表（前 period-1 项为 None）。"""
    n = len(prices)
    if n < period:
        return [None] * n
    k = 2.0 / (period + 1.0)
    out = [None] * (period - 1)
    prev = sum(prices[:period]) / float(period)
    out.append(prev)
    for p in prices[period:]:
        prev = p * k + prev * (1.0 - k)
        out.append(prev)
    return out


# ---------- 形态检测 ----------
def _ema_cross(closes, level="日线", pos_bars=_SIGNAL_POS_BARS):
    """EMA60 / EMA99 交叉检测（**双向**：金叉 + 死叉），并标注级别与金叉高低位。

    判定三步：
      1) 交叉必须发生在最近 _EMA_CROSS_LOOKBACK 根之内（避免陈年老叉一直挂着）；
      2) 方向：ef[a] <= es[a] 且 ef[b] > es[b] → 金叉；反向 → 死叉；
      3) 金叉额外按「交叉当根收盘价在近 pos_bars 根价格区间中的分位」分 低位 / 高位
         （≤ _SIGNAL_POS_LEVEL 记为低位，即从区间下半部启动的反转型金叉）。
    返回 dict；无有效交叉返回 None。
    """
    n = len(closes)
    if n < _EMA_SLOW + 20:
        return None
    ef, es = _ema(closes, _EMA_FAST), _ema(closes, _EMA_SLOW)
    i = n - 1
    if ef[i] is None or es[i] is None or not es[i]:
        return None
    found = None
    for k in range(1, _EMA_CROSS_LOOKBACK + 1):
        a, b = i - k, i - k + 1
        if None in (ef[a], es[a], ef[b], es[b]):
            continue
        if ef[a] <= es[a] and ef[b] > es[b]:
            found = ("golden", a, b, k)
            break
        if ef[a] >= es[a] and ef[b] < es[b]:
            found = ("death", a, b, k)
            break
    if not found:
        return None
    kind, _a, b, bars = found
    spread = (ef[i] - es[i]) / es[i] * 100.0
    fresh = (_EMA_CROSS_LOOKBACK - bars + 1) / float(_EMA_CROSS_LOOKBACK) * 0.20
    confidence = min(0.97, 0.60 + fresh + min(0.17, abs(spread) * 0.25))
    big = level.startswith("周")
    unit = "周" if big else "日"
    out = {
        "level": level,
        "levelKey": "week" if big else "day",
        "bigLevel": big,
        "dir": kind,
        "ema60": round(ef[i], 2),
        "ema99": round(es[i], 2),
        "barsAgo": bars,
        "span": bars,                                # 前端「距今」列复用
        "spread": round(spread, 2),
        "confidence": round(confidence, 2),
    }
    if kind == "golden":
        win = closes[max(0, b - pos_bars):b + 1]
        lo, hi = min(win), max(win)
        pos = (closes[b] - lo) / (hi - lo) if hi > lo else 0.5
        out["type"] = "EMA金叉"
        out["pos"] = "低位" if pos <= _SIGNAL_POS_LEVEL else "高位"
        out["posPct"] = round(pos * 100, 1)
        out["description"] = "%s EMA60 %.2f 上穿 EMA99 %.2f（%d %s前·%s金叉·价格处%s根区间%.0f%%分位）" % (
            level, ef[i], es[i], bars, unit, out["pos"], pos_bars, pos * 100)
    else:
        out["type"] = "EMA死叉"
        out["pos"] = ""
        out["description"] = "%s EMA60 %.2f 下穿 EMA99 %.2f（%d %s前）" % (
            level, ef[i], es[i], bars, unit)
    return out


def _detect_rsi_bullish_divergence(closes, lows):
    """
    RSI 底背离：价格创新低，但 RSI 不创新低（且 RSI 处于低位）。
    返回 (found, info)。
    """
    if len(closes) < 40:
        return False, None
    rsi = _rsi(closes, period=14)
    # 找最近两个显著价格低点（使用 lows）
    troughs = [i for i in range(1, len(lows) - 1)
               if lows[i] < lows[i - 1] and lows[i] < lows[i + 1]]
    if len(troughs) < 2:
        return False, None
    t1, t2 = troughs[-2], troughs[-1]
    # 只关注近期 80 根内的背离
    if t2 < len(lows) - 80:
        return False, None
    price_lower = lows[t2] < lows[t1]
    if not price_lower:
        return False, None
    if rsi[t1] is None or rsi[t2] is None:
        return False, None
    rsi_higher = rsi[t2] > rsi[t1]
    if not rsi_higher:
        return False, None
    # RSI 处于相对低位（< 45）
    if rsi[t2] >= 45:
        return False, None
    # 低点跌幅要显著（> 3%）
    price_drop = (lows[t1] - lows[t2]) / lows[t1]
    if price_drop < 0.03:
        return False, None
    confidence = round(0.55 + min(price_drop, 0.20) * 1.5 + (45 - rsi[t2]) / 100, 2)
    confidence = min(0.95, confidence)
    return True, {
        "type": "RSI底背离",
        "rsi1": round(rsi[t1], 1),
        "rsi2": round(rsi[t2], 1),
        "priceDrop": round(price_drop * 100, 1),
        "confidence": confidence,
        "span": t2 - t1,
        "description": f"价格新低 {lows[t2]:.2f}，RSI 抬高 {rsi[t1]:.1f}→{rsi[t2]:.1f}",
    }


# ---------- 扫描与缓存 ----------
def _load_signals_from_file():
    """启动时从文件加载上一次扫描结果。"""
    try:
        if os.path.exists(_SIGNAL_CACHE_FILE):
            with open(_SIGNAL_CACHE_FILE, "r", encoding="utf-8") as f:
                obj = json.load(f)
                if obj.get("v") != _SIGNAL_VERSION:
                    # 结构变了（v1 含头肩形态）→ 丢弃老缓存，由 get_market_signals 触发重扫
                    print("[signals] stale cache (v%s) discarded, rescan scheduled"
                          % obj.get("v"), file=sys.stderr)
                    return
                _SIGNAL_CACHE["data"] = obj.get("data", [])
                _SIGNAL_CACHE["scanDoneAt"] = obj.get("scanDoneAt")
                _SIGNAL_CACHE["t"] = time.time()
    except Exception:
        pass


def _save_signals_to_file():
    try:
        payload = {
            "v": _SIGNAL_VERSION,
            "data": _SIGNAL_CACHE["data"],
            "scanDoneAt": _SIGNAL_CACHE["scanDoneAt"],
            "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        }
        with open(_SIGNAL_CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        # 同步 public 目录，便于公开站静态部署
        public_file = os.path.join(BASE, "public", "market_signals.json")
        try:
            with open(public_file, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
        except Exception:
            pass
    except Exception:
        pass


def _analyze_one_stock(args):
    """单只股票技术分析：日线 + 周线双周期 EMA 交叉，外加日线 RSI 底背离。"""
    code, name, mktcap = args
    out = []
    day_rows = None
    try:
        # v188：只做日线（周线级别已下线——实测国内源美股分钟周期全不可用，8H 待数据源确认）
        for level, period, want in (("日线", "day", _SIGNAL_DAY_BARS),):
            try:
                res = get_kline(code, period, want)
            except Exception:
                res = None
            if not res or not res.get("ok"):
                continue
            rows = res.get("data", [])
            if not rows:
                continue
            if period == "day":
                day_rows = rows
            info = _ema_cross([r["c"] for r in rows], level)
            if not info:
                continue
            info["code"] = code
            info["name"] = name
            info["symbol"] = code.upper().replace("US", "")
            info["price"] = rows[-1]["c"]
            info["mktcap"] = mktcap
            info["date"] = rows[-1]["d"]
            out.append(info)
        # RSI 底背离只在日线上做
        if day_rows and len(day_rows) >= 40:
            ok, info = _detect_rsi_bullish_divergence([r["c"] for r in day_rows],
                                                      [r["l"] for r in day_rows])
            if ok:
                info["code"] = code
                info["name"] = name
                info["symbol"] = code.upper().replace("US", "")
                info["price"] = day_rows[-1]["c"]
                info["mktcap"] = mktcap
                info["date"] = day_rows[-1]["d"]
                info["level"] = "日线"
                info["levelKey"] = "day"
                info["bigLevel"] = False
                info["dir"] = "rsi"
                out.append(info)
        return out
    except Exception:
        return out


def _scan_market_signals():
    """后台扫描全部美股，找出符合市值要求的信号股。"""
    global _SIGNAL_CACHE
    with _SIGNAL_LOCK:
        if _SIGNAL_CACHE.get("scanning"):
            return
        _SIGNAL_CACHE["scanning"] = True
    try:
        wl = load_watchlist()
        us_stocks = [s for s in wl.get("stocks", []) if s.get("market") == "us"]
        if not us_stocks:
            return
        codes = [s["code"] for s in us_stocks]
        quotes = get_quotes(codes)
        qmap = {q["code"]: q for q in quotes if q.get("code")}
        tasks = []
        for s in us_stocks:
            code = s["code"]
            q = qmap.get(code, {})
            mktcap = q.get("mktcap")
            if not mktcap or mktcap < _MIN_SIGNAL_MKT_CAP or mktcap > _MAX_SIGNAL_MKT_CAP:
                continue
            tasks.append((code, q.get("name") or s.get("name", ""), mktcap))
        all_signals = []
        if tasks:
            with ThreadPoolExecutor(max_workers=_SIGNAL_MAX_WORKERS) as pool:
                for chunk in pool.map(_analyze_one_stock, tasks):
                    all_signals.extend(chunk)
        # 排序：市值降序 → 金叉优先 → 置信度降序
        _DIR_RANK = {"golden": 0, "death": 1, "rsi": 2}
        all_signals.sort(key=lambda x: (-(x.get("mktcap") or 0),
                                        _DIR_RANK.get(x.get("dir"), 3),
                                        -(x.get("confidence") or 0)))
        now_str = time.strftime("%Y-%m-%d %H:%M:%S")
        with _SIGNAL_LOCK:
            _SIGNAL_CACHE["data"] = all_signals
            _SIGNAL_CACHE["t"] = time.time()
            _SIGNAL_CACHE["scanDoneAt"] = now_str
            _SIGNAL_CACHE["scanning"] = False
        _save_signals_to_file()
        print(f"[signals] scanned {len(tasks)} stocks, found {len(all_signals)} signals at {now_str}", file=sys.stderr)
    except Exception as e:
        with _SIGNAL_LOCK:
            _SIGNAL_CACHE["scanning"] = False
        print(f"[signals] scan error: {e}", file=sys.stderr)


def get_market_signals():
    """返回缓存的市场信号。如果超过 24 小时未扫描或为空，则触发后台扫描。"""
    now = time.time()
    need_scan = False
    with _SIGNAL_LOCK:
        if not _SIGNAL_CACHE.get("data") and not _SIGNAL_CACHE.get("scanning"):
            need_scan = True
        elif now - _SIGNAL_CACHE.get("t", 0) > 86400 and not _SIGNAL_CACHE.get("scanning"):
            need_scan = True
    if need_scan:
        t = threading.Thread(target=_scan_market_signals, daemon=True)
        t.start()
    return {
        "ok": True,
        "data": _SIGNAL_CACHE.get("data", []),
        "scanning": _SIGNAL_CACHE.get("scanning", False),
        "scanDoneAt": _SIGNAL_CACHE.get("scanDoneAt"),
        "updatedAt": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(_SIGNAL_CACHE.get("t", 0))),
    }


def refresh_market_signals():
    """立即触发后台重新扫描。"""
    t = threading.Thread(target=_scan_market_signals, daemon=True)
    t.start()
    return {"ok": True, "msg": "scanning started"}


# 启动时从文件恢复缓存
_load_signals_from_file()


# ---------------------------------------------------------------- 搜索

def search(q):
    if not q:
        return []
    url = SEARCH_API + urllib.parse.quote(q)  # 该接口使用 UTF-8 编码
    try:
        text = fetch(url)
    except Exception:
        return []
    m = re.search(r'v_hint="([^"]*)"', text)
    if not m:
        return []
    val = m.group(1)
    try:
        val = val.encode("utf-8").decode("unicode_escape")
    except Exception:
        pass
    out = []
    for entry in val.split("^"):
        parts = entry.split("~")
        if len(parts) < 3:
            continue
        mk, code, name = parts[0], parts[1], parts[2]
        tag = parts[4] if len(parts) > 4 else ""
        if mk == "us":
            full = "us" + code.split(".")[0].upper()
        elif mk in ("sh", "sz", "hk", "bj"):
            full = mk + code
        else:
            full = normalize_code(code)
        cat = classify(full, name)
        if tag.upper() == "ETF":
            cat = "etf"
        out.append({"code": full, "name": name, "cat": cat, "tag": tag})
    return out


# ---------------------------------------------------------------- 自选表

DEFAULT_WATCHLIST = {"stocks": []}


def load_watchlist():
    try:
        with open(WATCHLIST, "r", encoding="utf-8") as f:
            obj = json.load(f)
    except Exception:
        return dict(DEFAULT_WATCHLIST)
    stocks = obj.get("stocks") or []
    # 把业绩优选标的自动打上 pick 标签，前端「业绩优选」分类才能显示
    pick_codes = set()
    try:
        for p in load_picks():
            c = p.get("code")
            if c:
                pick_codes.add(c)
    except Exception:
        pass
    fixed = []
    seen = set()
    for s in stocks:
        code = normalize_code(s.get("code", ""))
        if not code or code in seen:
            continue
        seen.add(code)
        item = {
            "code": code,
            "name": s.get("name", ""),
            "market": s.get("market") or classify(code, s.get("name", "")),
        }
        if s.get("tag"):
            item["tag"] = s["tag"]
        elif code in pick_codes:
            item["tag"] = "pick"
        fixed.append(item)
    obj["stocks"] = fixed
    return obj


def load_picks():
    """业绩优选明细（由 _screen_final.py 生成）"""
    try:
        with open(os.path.join(BASE, "picks_detail.json"), "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def load_institutions():
    """美股机构 13F 持仓数据（由 institutions.json 提供）"""
    try:
        with open(os.path.join(BASE, "institutions.json"), "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"quarter": "", "asOf": "", "institutions": []}


# ---------------------------------------------------------------- 市场日历 / 市场消息

# 缓存，减少外部接口调用
_NEWS_CACHE = {"t": 0, "data": [], "refreshing": False}
_NEWS_LOCK = threading.Lock()
NEWS_TTL = 60  # 新闻缓存 60 秒；靠后台预热线程保持热缓存，接口永不阻塞
_CALENDAR_CACHE = {"t": 0, "data": {}}
_EARNINGS_CACHE = {"t": 0, "data": [], "refreshing": False}
_REACTIONS_CACHE = {"t": 0, "data": {}}
_A_SHARE_IPO_CACHE = {"t": 0, "data": []}
# 财报结果（已发布美股财报的实际数据），10 分钟 TTL 兜底（预热线程每 3 分钟强刷）
_EARN_RESULTS_CACHE = {"t": 0, "data": None, "refreshing": False}
EARN_RESULTS_TTL = 600

# 各标的首次被判定为「已发布」的时间戳（用于新发布置顶排序；内存态，重启后重算）
_RELEASED_SEEN = {}


# ---------------------------------------------------------------- 美股财报日历

def us_eastern_now():
    """返回美东当前时间（考虑夏令时）。"""
    from datetime import datetime, timedelta
    now = datetime.utcnow()
    year = now.year
    # 美东夏令时：3 月第二个周日 02:00 ET -> 07:00 UTC
    mar_second_sun = datetime(year, 3, 14 - datetime(year, 3, 1).weekday(), 7, 0)
    # 美东冬令时开始：11 月第一个周日 02:00 ET -> 06:00 UTC
    nov_first_sun = datetime(year, 11, 7 - datetime(year, 11, 1).weekday(), 6, 0)
    is_dst = mar_second_sun <= now < nov_first_sun
    offset = -4 if is_dst else -5
    return now + timedelta(hours=offset)


def beijing_now():
    """返回北京时间（UTC+8，无夏令时）。"""
    from datetime import datetime, timedelta
    return datetime.utcnow() + timedelta(hours=8)


def _parse_mktcap(s):
    """把 Nasdaq 的市值字符串（$2,939,328,411）解析成美元数值；失败返回 None。"""
    if not s:
        return None
    try:
        v = float(str(s).replace("$", "").replace(",", "").strip())
        return v if v > 0 else None
    except Exception:
        return None


import re as _re
_CJK_RE = _re.compile(r'[\u4e00-\u9fff]')


# 常见美股行业映射（symbol -> 中文行业）+ 名称关键词兜底
_SECTOR_MAP = {
    # 科技
    "AAPL": "科技", "MSFT": "科技", "NVDA": "科技", "GOOGL": "科技", "GOOG": "科技",
    "META": "科技", "AMZN": "科技", "TSLA": "科技", "AVGO": "科技", "ORCL": "科技",
    "AMD": "科技", "INTC": "科技", "CRM": "科技", "ADBE": "科技", "CSCO": "科技",
    "ACN": "科技", "IBM": "科技", "TXN": "科技", "QCOM": "科技", "AMAT": "科技",
    "MU": "科技", "NOW": "科技", "PANW": "科技", "SNOW": "科技", "PLTR": "科技",
    "CRWD": "科技", "NET": "科技", "DDOG": "科技", "ZS": "科技", "OKTA": "科技",
    "RBLX": "科技", "UBER": "科技", "LYFT": "科技", "ABNB": "科技", "BKNG": "科技",
    "NFLX": "科技", "COIN": "科技", "HOOD": "科技", "SQ": "科技", "PYPL": "科技",
    "SHOP": "科技", "MELI": "科技", "JD": "科技", "BABA": "科技", "PDD": "科技",
    "NTES": "科技", "TCOM": "科技", "ZTO": "科技", "LI": "科技", "NIO": "科技",
    "XPEV": "科技", "DASH": "科技", "DD": "科技", "SNAP": "科技", "PINS": "科技",
    "TWLO": "科技", "FSLY": "科技", "CFLT": "科技", "MDB": "科技", "ESTC": "科技",
    "S": "科技", "GTLB": "科技", "PATH": "科技", "AI": "科技", "BIGC": "科技",
    "WIX": "科技", "VTEX": "科技", "LSPD": "科技", "TOST": "科技", "BILL": "科技",
    "MNDY": "科技", "ASAN": "科技", "SMAR": "科技", "DOCU": "科技", "ZM": "科技",
    "RNG": "科技", "FIVN": "科技", "EGHT": "科技", "LAW": "科技", "SPLK": "科技",
    "DATADOG": "科技", "CLOUDFLARE": "科技", "PALANTIR": "科技", "NUTANIX": "科技",
    # 医疗
    "JNJ": "医疗", "UNH": "医疗", "LLY": "医疗", "ABBV": "医疗", "PFE": "医疗",
    "MRK": "医疗", "TMO": "医疗", "ABT": "医疗", "DHR": "医疗", "BMY": "医疗",
    "AMGN": "医疗", "GILD": "医疗", "REGN": "医疗", "VRTX": "医疗", "BIIB": "医疗",
    "ISRG": "医疗", "ZTS": "医疗", "CVS": "医疗", "CI": "医疗", "HUM": "医疗",
    "ELV": "医疗", "BSX": "医疗", "SYK": "医疗", "MDT": "医疗", "GSK": "医疗",
    "AZN": "医疗", "SNY": "医疗", "NVO": "医疗", "RHHBY": "医疗", "MRNA": "医疗",
    "BNTX": "医疗", "PNTG": "医疗", "ALHC": "医疗", "DVA": "医疗", "USPH": "医疗",
    "ACHC": "医疗", "AMED": "医疗", "ENSG": "医疗", "EHC": "医疗", "CYH": "医疗",
    # 金融
    "BRK.B": "金融", "JPM": "金融", "V": "金融", "MA": "金融", "BAC": "金融",
    "WFC": "金融", "GS": "金融", "MS": "金融", "C": "金融", "AXP": "金融",
    "BLK": "金融", "SPGI": "金融", "CME": "金融", "ICE": "金融", "PNC": "金融",
    "USB": "金融", "TFC": "金融", "SCHW": "金融", "BK": "金融", "STT": "金融",
    "AIG": "金融", "CB": "金融", "MMC": "金融", "PGR": "金融", "TRV": "金融",
    "ALL": "金融", "MET": "金融", "PRU": "金融", "AON": "金融", "COF": "金融",
    "AFL": "金融", "SYF": "金融", "ALLY": "金融", "CINF": "金融", "L": "金融",
    "MKL": "金融", "Y": "金融", "RNR": "金融", "RE": "金融", "BRO": "金融",
    "WDAY": "科技",  # 财务SaaS，归科技
    # 消费
    "WMT": "消费", "COST": "消费", "HD": "消费", "PG": "消费", "KO": "消费",
    "PEP": "消费", "MCD": "消费", "NKE": "消费", "SBUX": "消费", "TJX": "消费",
    "LOW": "消费", "TGT": "消费", "CCL": "消费", "MAR": "消费", "HLT": "消费",
    "YUM": "消费", "CMG": "消费", "DPZ": "消费", "DHI": "消费", "NVR": "消费",
    "LULU": "消费", "ELF": "消费", "ULTA": "消费", "COTY": "消费", "CL": "消费",
    "KMB": "消费", "GIS": "消费", "K": "消费", "CPB": "消费", "HSY": "消费",
    "MDLZ": "消费", "KHC": "消费", "MO": "消费", "PM": "消费", "STZ": "消费",
    "DEO": "消费", "MNST": "消费", "RELIANCE": "消费", "TATAMOTORS": "消费",
    "NFLX": "科技",  # 流媒体，科技
    "AMC": "消费", "GME": "消费", "BBBY": "消费", "DKNG": "消费", "CHDN": "消费",
    "MGM": "消费", "WYNN": "消费", "LVS": "消费", "CZR": "消费",
    # 通信/传媒
    "VZ": "通信", "T": "通信", "TMUS": "通信", "CHTR": "通信", "CMCSA": "通信",
    "DIS": "传媒", "WBD": "传媒", "PARA": "传媒", "FOX": "传媒", "FOXA": "传媒",
    "NYT": "传媒", "SPOT": "传媒", "SIRI": "传媒", "GOGO": "通信", "USM": "通信",
    # 能源
    "XOM": "能源", "CVX": "能源", "COP": "能源", "EOG": "能源", "MPC": "能源",
    "PSX": "能源", "VLO": "能源", "OXY": "能源", "DVN": "能源", "FANG": "能源",
    "MRO": "能源", "KMI": "能源", "WMB": "能源", "SLB": "能源", "HAL": "能源",
    "BKR": "能源", "OKE": "能源", "ENPH": "能源", "SEDG": "能源", "FSLR": "能源",
    "NEE": "能源", "DUK": "能源", "SO": "能源", "AEP": "能源", "EXC": "能源",
    "SRE": "能源", "PEG": "能源", "ED": "能源", "ETR": "能源", "CEG": "能源",
    # 工业
    "GE": "工业", "HON": "工业", "CAT": "工业", "BA": "工业", "RTX": "工业",
    "LMT": "工业", "NOC": "工业", "GD": "工业", "TDG": "工业", "WM": "工业",
    "RSG": "工业", "CSX": "工业", "UNP": "工业", "NSC": "工业", "FDX": "工业",
    "UPS": "工业", "MMM": "工业", "ITW": "工业", "EMR": "工业", "ETN": "工业",
    "PH": "工业", "CMI": "工业", "PCAR": "工业", "ROK": "工业", "GWW": "工业",
    # 材料
    "LIN": "材料", "APD": "材料", "SHW": "材料", "FCX": "材料", "NEM": "材料",
    "ECL": "材料", "DOW": "材料", "DD": "材料", "PPG": "材料", "BLL": "材料",
    "NUE": "材料", "VMC": "材料", "MLM": "材料", "CRH": "材料", "AEM": "材料",
    "GOLD": "材料", "WPM": "材料", "FNV": "材料", "RGLD": "材料",
    # 房地产
    "PLD": "房地产", "AMT": "房地产", "EQIX": "房地产", "CCI": "房地产", "PSA": "房地产",
    "O": "房地产", "SPG": "房地产", "WELL": "房地产", "AVB": "房地产", "EQR": "房地产",
    "DLR": "房地产", "EXR": "房地产", "UDR": "房地产", "VTR": "房地产", "BXP": "房地产",
}


# 动态加载 Nasdaq 查询缓存（覆盖更多“其他”股票）
_SECTOR_CACHE = {}
try:
    _base = os.path.dirname(os.path.abspath(__file__))
    _candidate_files = [
        os.path.join(_base, "sector_cache.json"),
        os.path.join(os.path.dirname(_base), "sector_cache.json"),
        os.path.join(_base, "public", "sector_cache.json"),
    ]
    for _scf in _candidate_files:
        if os.path.exists(_scf):
            with open(_scf, "r", encoding="utf-8") as _f:
                _SECTOR_CACHE = json.load(_f)
            break
except Exception:
    _SECTOR_CACHE = {}


def _guess_sector(symbol, name=""):
    sym = (symbol or "").upper().strip()
    if sym in _SECTOR_MAP:
        return _SECTOR_MAP[sym]
    if sym in _SECTOR_CACHE:
        return _SECTOR_CACHE[sym]
    nm = (name or "").lower()
    # 关键词兜底（按优先级排列）
    if any(k in nm for k in (
        "pharma", "biotech", "medical", "health", "therapeutic", "laboratories",
        "diagnostics", "life sciences", "vaccine", "oncology", "pharmaceutical",
        "ophthalmic", "medical devices", "clinical", "drug", "therapeutics",
        "hospital", "senior living", "home care", "dental", "vision care"
    )):
        return "医疗"
    if any(k in nm for k in (
        "bank", "financial", "credit", "insurance", "capital", "asset management",
        "wealth", "investment", "mortgage", "reinsurance", "fintech",
        "bancorp", "bancshares", "holding corp", "brokerage", "exchange",
        "payments", "clearing", "lending", "finance", "money",
        "asset manager", "private equity", "venture capital", "business development company"
    )):
        return "金融"
    if any(k in nm for k in (
        "technology", "software", "semiconductor", "microchip", "data", "cyber",
        "cloud", "artificial intelligence", "internet", "online", "digital",
        "platform", "automation", "robotics", "electronics", "hardware", "network",
        "saas", "quantum", "bitcoin", "crypto", "blockchain", "data center",
        "information technology", "it services", "computer", "communications equipment",
        "electronic components", "photonics", "laser", "optics", "satellite",
        "space", "rocket", "e-commerce", "marketplace", "app", "artificial"
    )):
        return "科技"
    if any(k in nm for k in (
        "energy", "oil", "gas", "petroleum", "pipeline", "solar", "renewable",
        "utilities", "power", "electric", "nuclear", "coal", "lng", "drilling",
        "exploration", "production", "refining", "midstream", "upstream"
    )):
        return "能源"
    if any(k in nm for k in (
        "retail", "consumer", "restaurant", "food", "beverage", "apparel",
        "fashion", "luxury", "grocery", "supermarket", "hotel", "travel",
        "entertainment", "media", "streaming", "airlines", "automotive", "auto",
        "vehicle", "casino", "gaming", "leisure", "sport", "footwear",
        "restaurants", "fast food", "coffee", "alcohol", "tobacco", "personal care",
        "home improvement", "furnishing", "toy", "jewelry", "cosmetics"
    )):
        return "消费"
    if any(k in nm for k in (
        "real estate", "reit", "property", "housing", "mortgage reit"
    )):
        return "房地产"
    if any(k in nm for k in (
        "materials", "chemical", "mining", "metals", "steel", "aluminum",
        "gold", "silver", "copper", "precious metals", "paper", "pulp",
        "forest", "lumber", "fertilizer", "agriculture", "commodities"
    )):
        return "材料"
    if any(k in nm for k in (
        "industrial", "manufacturing", "aerospace", "defense", "machinery",
        "construction", "engineering", "logistics", "transportation", "waste",
        "government technical", "military", "infrastructure", "building",
        "electrical equipment", "pollution control", "environmental", "water",
        "rail", "trucking", "marine", "shipping", "airport", "automation"
    )):
        return "工业"
    if any(k in nm for k in (
        "telecom", "communication", "wireless", "broadband", "network",
        "phone", "cellular", "broadcasting", "cable", "media"
    )):
        return "通信"
    return "其他"


def _sector_time_sort_key(x):
    """同一天内排序：盘后 -> 盘前 -> 时间未定；同类按市值降序。"""
    t = x.get("time") or ""
    if t == "time-after-hours":
        time_order = 0
    elif t == "time-pre-market":
        time_order = 1
    else:
        time_order = 2
    mc = _parse_mktcap(x.get("marketCap")) or 0
    return (time_order, -mc, x.get("symbol") or "")


def _fetch_cn_names(symbols):
    """批量获取美股中文名（腾讯行情接口自带）。

    仅当名称含中文字符时才认为有中文名；英文名为空（视为没有中文名）。
    返回 {symbol: cn_name}。
    """
    result = {}
    syms = [s for s in symbols if s]
    if not syms:
        return result

    def _flush(batch):
        if not batch:
            return
        q = ",".join("us" + s for s in batch)
        try:
            raw = fetch(QUOTE_API + q, timeout=10)
        except Exception:
            return
        for ln in raw.split(";"):
            if "=" not in ln:
                continue
            m = _re.search(r"us([A-Z0-9.]+)=", ln)
            if not m:
                continue
            sym = m.group(1)
            try:
                content = ln.split('"')[1]
            except Exception:
                continue
            parts = content.split("~")
            name = parts[1] if len(parts) > 1 else ""
            if name and _CJK_RE.search(name):
                result[sym] = name

    # 每批最多 60 个，控制请求规模
    for i in range(0, len(syms), 60):
        _flush(syms[i:i + 60])
        time.sleep(0.05)
    return result


def _fetch_one_earnings_day(args):
    """美股财报日历：数据源为 Nasdaq（境外）。

    国内目前无免费、稳定、覆盖全的等价实时源；为保证面板可用，
    美股财报日历恢复使用 Nasdaq Earnings Calendar API。
    其他模块（K线、行情、宏观等）仍使用国内源。
    """
    d, today_str = args

    def time_label(t):
        if t == "time-pre-market":
            return "盘前"
        if t == "time-after-hours":
            return "盘后"
        return "时间未定"

    rows = []
    try:
        url = "https://api.nasdaq.com/api/calendar/earnings?date=" + d
        # Nasdaq 为境外站点，使用较短超时避免卡住；pool=False 避免复用死连接
        j = fetch_json(url, timeout=8, pool=False)
        rows = j.get("data", {}).get("rows", []) or []
    except Exception:
        rows = []

    out = []
    for r in rows:
        try:
            eps = (r.get("epsForecast") or "").strip()
            # 日历的 eps 列：只有「已发布」才会填充实际值（未来日期为空），
            # 因此它是判定 released 与取实际 EPS 的最佳来源。
            eps_act = (r.get("eps") or "").strip()
            last_eps = (r.get("lastYearEPS") or "").strip()
            mc_raw = (r.get("marketCap") or "").strip()
            symbol = (r.get("symbol") or "").strip()
            name = (r.get("name") or "").strip()
            out.append({
                "date": d,
                "symbol": symbol,
                "name": name,
                "marketCap": mc_raw,
                "fiscalQuarter": (r.get("fiscalQuarterEnding") or "").strip(),
                "epsActual": eps_act if eps_act else None,
                "surprise": (r.get("surprise") or "").strip() or None,
                "epsForecast": eps if eps else None,
                "lastYearEPS": last_eps if last_eps else None,
                "lastYearRptDt": (r.get("lastYearRptDt") or "").strip(),
                "time": (r.get("time") or "").strip(),
                "timeLabel": time_label(r.get("time")),
                "estimates": r.get("noOfEsts") or None,
                "sector": _guess_sector(symbol, name),
                "status": "today" if d == today_str
                          else ("past" if d < today_str else "upcoming"),
            })
        except Exception:
            continue
    return out


def _refresh_us_earnings():
    """后台刷新美股财报缓存（并发抓取 34 天）。"""
    import threading
    if _EARNINGS_CACHE.get("refreshing"):
        return
    _EARNINGS_CACHE["refreshing"] = True

    def _run():
        from datetime import timedelta
        from concurrent.futures import ThreadPoolExecutor
        try:
            # 对国内用户，财报日历以北京时间定义「今日」，避免美东时间滞后一天
            local_today = beijing_now().date()
            local_today_str = local_today.isoformat()
            dates = [(local_today + timedelta(days=d)).isoformat() for d in range(-3, 31)]
            args = [(d, local_today_str) for d in dates]

            all_rows = []
            with ThreadPoolExecutor(max_workers=8) as pool:
                for rows in pool.map(_fetch_one_earnings_day, args):
                    all_rows.extend(rows)

            # 按日期升序；同一天内：盘后 -> 盘前 -> 时间未定，同类按市值降序
            all_rows.sort(key=lambda x: (x["date"], _sector_time_sort_key(x)))

            # 补充美股中文名（腾讯行情自带；英文名称视为无中文名）
            try:
                unique_syms = sorted({r["symbol"] for r in all_rows if r.get("symbol")})
                cn_map = _fetch_cn_names(unique_syms)
                for r in all_rows:
                    r["cnName"] = cn_map.get(r["symbol"])
            except Exception:
                pass

            _EARNINGS_CACHE["t"] = time.time()
            _EARNINGS_CACHE["data"] = all_rows
        finally:
            _EARNINGS_CACHE["refreshing"] = False

    threading.Thread(target=_run, daemon=True).start()


# ---- 美股 ETF 持仓（stockanalysis.com，国内直连可用；持仓季度级变化，缓存 12h）----
_ETF_HOLD_CACHE = {}          # sym -> (ts, data)
_ETF_HOLD_TTL = 12 * 3600
_ETF_HOLD_DIR = os.path.join(BASE, "etf_holdings_cache")


def _devalue_deref(arr, v):
    """解 devalue 序列化的索引引用（stockanalysis.com __data.json）。"""
    while isinstance(v, int) and 0 <= v < len(arr):
        v = arr[v]
    return v


def get_us_etf_holdings(code):
    """美股 ETF 前几大持仓。code 形如 usSPY → stockanalysis.com /etf/spy/holdings。
    返回 {ok, code, name, date, count, holdings:[{symbol,name,weight,shares}]}。"""
    m = re.match(r"^us([A-Za-z0-9\.\-/]{1,10})$", code or "")
    if not m:
        return {"ok": False, "error": "bad code", "holdings": []}
    sym = m.group(1).upper()
    now = time.time()
    hit = _ETF_HOLD_CACHE.get(sym)
    if hit and now - hit[0] < _ETF_HOLD_TTL:
        out = dict(hit[1]); out["cached"] = True
        return out
    # 磁盘缓存兜底（服务重启后立即可用）
    try:
        with open(os.path.join(_ETF_HOLD_DIR, sym + ".json"), encoding="utf-8") as f:
            disk = json.load(f)
        if disk.get("fetchTs") and now - disk["fetchTs"] < _ETF_HOLD_TTL:
            _ETF_HOLD_CACHE[sym] = (disk["fetchTs"], disk)
            out = dict(disk); out.pop("fetchTs", None); out["cached"] = True
            return out
    except Exception:
        disk = None
    try:
        url = "https://stockanalysis.com/etf/{}/holdings/__data.json".format(sym.lower())
        j = _fetch_json_with_gzip(url, timeout=15)
        node = None
        for nd in j.get("nodes", []):
            d = nd.get("data")
            if isinstance(d, list) and d and isinstance(d[0], dict) and "holdings" in d[0]:
                node = d
                break
        if node is None:
            raise ValueError("holdings node not found")
        meta = node[0]
        _date = _devalue_deref(node, meta.get("date"))
        _count = _devalue_deref(node, meta.get("count"))
        if not isinstance(_date, str):
            _date = ""
        if not isinstance(_count, int):
            _count = None
        raw = node[meta["holdings"]] if isinstance(meta.get("holdings"), int) else []
        items = []
        for entry in raw:
            # raw 元素是指向 node 数组的 int 索引（也可能是内联 dict，做兼容）
            if isinstance(entry, int) and 0 <= entry < len(node):
                entry = node[entry]
            if not isinstance(entry, dict):
                continue
            symv = _devalue_deref(node, entry.get("s"))
            namev = _devalue_deref(node, entry.get("n"))
            wv = _devalue_deref(node, entry.get("as"))
            shv = _devalue_deref(node, entry.get("sh"))
            if not symv or not isinstance(namev, str):
                continue
            items.append({
                "symbol": str(symv).lstrip("$"),
                "name": namev,
                "weight": str(wv) if wv else "",
                "shares": str(shv) if shv else "",
            })
        if not items:
            raise ValueError("empty holdings")
        out = {
            "ok": True, "code": code, "symbol": sym,
            "date": _date,
            "count": _count,
            "holdings": items[:25],
        }
        _ETF_HOLD_CACHE[sym] = (now, out)
        try:
            os.makedirs(_ETF_HOLD_DIR, exist_ok=True)
            disk_out = dict(out); disk_out["fetchTs"] = now
            with open(os.path.join(_ETF_HOLD_DIR, sym + ".json"), "w", encoding="utf-8") as f:
                json.dump(disk_out, f, ensure_ascii=False)
        except Exception:
            pass
        return out
    except Exception as e:
        # 抓取失败：若有过期磁盘缓存则降级返回（标注 stale）
        if disk:
            out = dict(disk); out.pop("fetchTs", None); out["cached"] = True; out["stale"] = True
            return out
        return {"ok": False, "error": str(e), "holdings": []}


def get_us_earnings():
    """获取美股财报日历：过去 3 天 + 未来 30 天（覆盖已发布和待发布）。

    数据源：Nasdaq Earnings Calendar API，按天请求后合并、排序。
    策略：优先返回缓存；缓存过期时如果有旧数据，立即返回旧数据并在后台刷新；
          完全没有缓存时才同步抓取。
    """
    now = time.time()
    cached = _EARNINGS_CACHE["data"]
    age = now - _EARNINGS_CACHE["t"]

    # 缓存有效 -> 直接返回
    if age < 600 and cached:
        return cached

    # 缓存过期但有旧数据 -> 先返回旧数据，后台刷新
    if cached:
        _refresh_us_earnings()
        return cached

    # 完全没有缓存 -> 同步抓取一次（首次访问）
    _refresh_us_earnings()
    # 等待后台完成（最多 60 秒）
    for _ in range(600):
        if not _EARNINGS_CACHE["refreshing"]:
            break
        time.sleep(0.1)
    return _EARNINGS_CACHE["data"]


# ------------------------------------------------- 美股扩展时段（盘后 / 盘前）行情
# 腾讯行情的美股报价只反映常规时段：最新价 = 最近一次常规收盘，盘后/盘前不体现。
# 新浪 gb_ 接口可批量拉取且自带盘前/盘后字段（国内源、免鉴权、GBK 编码）。
SINA_US_API = "https://hq.sinajs.cn/list="
SINA_US_HEADERS = {"Referer": "https://finance.sina.com.cn"}


def _us_phase(now=None):
    """按美东时钟返回 (时段, 美东时间)，时段 ∈ 盘前 / 盘中 / 盘后 / 休市。

    夏令时：3 月第二个周日 07:00 UTC 起、11 月第一个周日 06:00 UTC 止（美东 UTC-4）。
    """
    import datetime as _dt
    utc = now or _dt.datetime.utcnow()

    def _nth_sunday(year, month, n):
        d = _dt.date(year, month, 1)
        return d + _dt.timedelta(days=((6 - d.weekday()) % 7) + 7 * (n - 1))

    try:
        dst_start = _dt.datetime.combine(_nth_sunday(utc.year, 3, 2), _dt.time(7, 0))
        dst_end = _dt.datetime.combine(_nth_sunday(utc.year, 11, 1), _dt.time(6, 0))
        off = -4 if dst_start <= utc < dst_end else -5
    except Exception:
        off = -4
    et = utc + _dt.timedelta(hours=off)
    if et.weekday() >= 5:
        return "休市", et
    hm = et.hour * 60 + et.minute
    if 4 * 60 <= hm < 9 * 60 + 30:
        return "盘前", et
    if 9 * 60 + 30 <= hm < 16 * 60:
        return "盘中", et
    if 16 * 60 <= hm < 20 * 60:
        return "盘后", et
    return "休市", et


def _fetch_sina_us(symbols):
    """批量拉取新浪美股行情（含盘后/盘前），返回 {SYMBOL: {...}}。

    字段（gb_ 前缀，GBK，逗号分隔 36 项）：
      [0]名称 [1]最新价(=最近一次常规收盘) [2]相对昨收涨跌幅% [3]行情时间(北京)
      [5]开盘 [6]最高 [7]最低 [10]成交量 [12]市值 [26]昨收
      [21]盘后价 [22]盘后涨跌幅% [23]盘后涨跌额 [24]盘后时间(ET) [25]收盘时间(ET) [27]盘后成交量
      [34]盘前价（无盘前成交时与 [1] 相同） [35]盘前参考价
    实测校验：ORCL/ADBE/CPRT/DSGX/M/VFS/AAPL 七只的「盘后价 ÷ [1] − 1」全部等于 [22]。
    """
    out = {}
    syms = [s for s in symbols if s]
    for i in range(0, len(syms), 80):
        chunk = syms[i:i + 80]
        url = SINA_US_API + ",".join("gb_" + s.lower() for s in chunk)
        try:
            text = fetch(url, timeout=10, extra_headers=SINA_US_HEADERS)
        except Exception:
            continue
        for line in text.split(";"):
            m = re.match(r'var hq_str_gb_([\w.\-]+)="(.*)"', line.strip())
            if not m:
                continue
            f = m.group(2).split(",")
            if len(f) < 27:
                continue
            sym = m.group(1).upper()

            def g(idx, _f=f):
                return _f[idx].strip() if idx < len(_f) else ""

            def n(idx):
                v = g(idx)
                if v in ("", "-", "--"):
                    return None
                try:
                    return float(v)
                except Exception:
                    return None

            out[sym] = {
                "close": n(1), "chgPct": n(2), "quoteTime": g(3), "prevClose": n(26),
                "postPrice": n(21), "postPct": n(22), "postChg": n(23),
                "postTime": g(24), "closeTime": g(25), "postVol": n(27),
                "prePrice": n(34), "preMid": n(35),
            }
    return out


# ------------------------------------------------- 雪球美股行情（含夜盘，主源）
# 覆盖度对比（2026-09-11 实测）：新浪/腾讯只到 20:00 ET 的盘后收盘就冻结，
# **夜盘（20:00–04:00 ET，Blue Ocean 隔夜时段）完全没有**；雪球有独立的夜盘字段。
# 雪球接口必须带 cookie（缺 cookie 报 error_code 400016），cookie 由访问 xueqiu.com 首页下发。
XQ_BATCH_API = "https://stock.xueqiu.com/v5/stock/batch/quote.json?extend=detail&symbol="
XQ_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
         "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
_XQ_COOKIE = {"v": "", "t": 0}


def _xq_cookie(force=False):
    """取雪球 cookie（内存缓存 30 分钟；失败/失效时 force 重取）。"""
    import http.cookiejar as _cj
    now = time.time()
    if not force and _XQ_COOKIE["v"] and now - _XQ_COOKIE["t"] < 1800:
        return _XQ_COOKIE["v"]
    jar = _cj.CookieJar()
    # ProxyHandler({}) = 不走系统代理（境内源直连）
    op = urllib.request.build_opener(urllib.request.ProxyHandler({}),
                                     urllib.request.HTTPCookieProcessor(jar))
    req = urllib.request.Request("https://xueqiu.com/hq",
                                 headers={"User-Agent": XQ_UA, "Accept": "text/html"})
    try:
        op.open(req, timeout=12).read()
    except Exception:
        pass
    val = "; ".join("%s=%s" % (c.name, c.value) for c in jar)
    _XQ_COOKIE["v"], _XQ_COOKIE["t"] = val, now
    return val


def _et_offset_hours(utc_dt):
    """美东相对 UTC 的偏移（夏令时 -4 / 冬令时 -5）。"""
    import datetime as _dt

    def _nth_sunday(year, month, n):
        d = _dt.date(year, month, 1)
        return d + _dt.timedelta(days=((6 - d.weekday()) % 7) + 7 * (n - 1))

    try:
        s = _dt.datetime.combine(_nth_sunday(utc_dt.year, 3, 2), _dt.time(7, 0))
        e = _dt.datetime.combine(_nth_sunday(utc_dt.year, 11, 1), _dt.time(6, 0))
        return -4 if s <= utc_dt < e else -5
    except Exception:
        return -4


def _et_of_ms(ms):
    """毫秒时间戳 → 美东时间（datetime）。"""
    import datetime as _dt
    if not ms:
        return None
    try:
        utc = _dt.datetime.utcfromtimestamp(float(ms) / 1000.0)
    except Exception:
        return None
    return utc + _dt.timedelta(hours=_et_offset_hours(utc))


def _session_of_et(et):
    """按美东时刻判断它属于哪个时段：盘前 / 盘中 / 盘后 / 夜盘。

    夜盘 = 20:00–04:00 ET（Blue Ocean 隔夜时段，新浪腾讯都不提供）。
    不区分工作日，因为时段标签是「这一笔成交发生在何时」，周末自然停在最后一个时段。
    实测（2026-09-11 04:00–04:08 ET）：盘前 04:00–09:30 这一段雪球 timestamp_ext 持续刷新，
    本判据稳定返回「盘前」，夜盘那一笔停在 04:00 ET 之前不再更新。
    """
    if et is None:
        return ""
    hm = et.hour * 60 + et.minute
    if 4 * 60 <= hm < 9 * 60 + 30:
        return "盘前"
    if 9 * 60 + 30 <= hm < 16 * 60:
        return "盘中"
    if 16 * 60 <= hm < 20 * 60:
        return "盘后"
    return "夜盘"


def _fetch_xq_quotes(symbols):
    """批量拉取雪球美股行情（常规 + 盘前盘后 + 夜盘），返回 {SYMBOL: {...}}。

    关键字段：current / timestamp（常规）、current_ext / timestamp_ext（盘前盘后）、
              current_night_session / timestamp_night_session（夜盘）、last_close（前一日常规收盘）。
    字段口径（用雪球日线核对过）：current = 最新常规交易日收盘（其 timestamp 是该日 16:00–16:10 ET
              的收盘快照），last_close = 它前面那一个常规交易日收盘。
              例：M 09-09 收 21.51 / 09-10 收 20.5 → last_close=21.51、current=20.5。
    实测①：ORCL 夜盘 current_night_session=161.18（+5.39%），与 TradingView 夜盘图一致。
    实测②（2026-09-11 04:03–04:08 ET 盘前）：timestamp_ext 持续刷新（ORCL 04:03:07→04:08:16，
              AAPL 04:03:06→04:06:36，CPRT 04:02:46→04:06:19，KR 04:01:56→04:08:18），
              且始终晚于 timestamp_night_session（夜盘停在 03:59–04:00 ET，Blue Ocean 04:00 ET 收市），
              market.status 亦为「盘前交易」→ 盘前用 current_ext/ts_ext 判时段完全正确。
              注：极冷门票（如 M）在 04:00 ET 刚开盘的几分钟可能无成交，ts_ext 会停住，
                  但因夜盘 04:00 ET 后不再更新，latest-timestamp 判据仍会稳定落在「盘前」。
    """
    out = {}
    syms = [str(s).upper() for s in symbols if s]
    if not syms:
        return out
    for attempt in (0, 1):
        cookie = _xq_cookie(force=(attempt > 0))
        if not cookie:
            continue
        headers = {"User-Agent": XQ_UA, "Cookie": cookie,
                   "Referer": "https://xueqiu.com/", "Accept": "application/json"}
        retry_cookie = False
        for i in range(0, len(syms), 40):
            chunk = syms[i:i + 40]
            url = XQ_BATCH_API + ",".join(chunk)
            try:
                raw = _fetch_raw(url, timeout=12, extra_headers=headers, pool=False)
                j = json.loads(raw.decode("utf-8", errors="replace"))
            except Exception:
                continue
            if j.get("error_code"):
                retry_cookie = True   # cookie 失效 → 换新 cookie 整轮重试
                break
            for it in ((j.get("data") or {}).get("items") or []):
                q = it.get("quote") or {}
                s = str(q.get("symbol") or "").upper()
                if not s:
                    continue
                out[s] = {
                    "current": q.get("current"),
                    "last_close": q.get("last_close"),
                    "percent": q.get("percent"),
                    "ts_reg": q.get("timestamp"),
                    "current_ext": q.get("current_ext"),
                    "percent_ext": q.get("percent_ext"),
                    "ts_ext": q.get("timestamp_ext"),
                    "current_night": q.get("current_night_session"),
                    "percent_night": q.get("percent_night_session"),
                    "ts_night": q.get("timestamp_night_session"),
                    "market_status": (it.get("market") or {}).get("status"),
                }
        if out and not retry_cookie:
            break
        if out:
            break
    return out


def _reaction_base(src, pre_release, rel_date, ts_reg, cur, prev):
    """挑「财报发布前最后一个常规收盘」当涨跌基准。

    雪球只给两个常规收盘：current（最新常规交易日收盘）与 last_close（它前面那一个）。
    哪个才算「发布前最后一个收盘」，取决于发布日与 current 所属交易日的关系：

    - src == "盘中"：current 是当日实时价，基准只能是前一日常规收盘 last_close。
    - 发布日 > 最新常规价所属交易日：发布日就是今天（最新那一笔常规价还停在昨天收盘），
      用 current —— 昨天收盘正是发布前最后一个常规收盘。
    - 发布日 == 最新常规价所属交易日：盘后发布用当日常规收盘 current，
      盘前发布用前一日收盘 last_close。
    - 发布日 < 最新常规价所属交易日：发布后已走完整个常规交易日，取 last_close。

    实测修正（2026-09-11 盘前 04:00–04:08 ET）：旧逻辑「盘前一律用 last_close」在
      「发布日=当天盘前」的票上会多算一整个常规交易日的涨跌。KR（09-11 盘前发布，
      current=56.95 为 09-10 收盘 / last_close=56.44 为 09-09 收盘，盘前价 57.83）：
      正确 = 57.83/56.95−1 = +1.55%，旧逻辑给出 57.83/56.44−1 = +2.46%（错 +0.9pct）。
      而 M（09-10 盘前发布）在 09-11 盘前时 reg_date=09-10 == rel_date → 仍用 last_close
      = 21.51（09-09 收盘，即发布前最后收盘），20.55/21.51−1 = −4.46% 保持不变。
    """
    if src == "盘中":
        return prev
    et = _et_of_ms(ts_reg)
    reg_date = et.strftime("%Y-%m-%d") if et else ""
    if reg_date and rel_date:
        if reg_date < rel_date:
            return cur
        if reg_date == rel_date:
            return prev if pre_release else cur
        return prev
    return prev if pre_release else cur


def get_us_earnings_reactions():
    """已发布财报个股的「财报后股价反应」，覆盖 盘中 / 盘前 / 盘后 / 夜盘 全时段（24 小时）。

    语义：财报后累计涨跌 = 最新成交价 ÷ 财报前最后常规收盘 − 1
    取价：在「常规价 / 扩展时段价 / 夜盘价」三笔里取**时间戳最新的那一笔**，
          并用该时间戳所处的美东时段作为标签（盘前 / 盘中 / 盘后 / 夜盘）。
          —— 这样不必猜「现在是什么时段」，也不会把停更的旧价当成当前价。
    基准：统一为「财报发布前最后一个常规收盘」，由 _reaction_base() 按发布日/时段挑
          current 还是 last_close（见该函数注释与实测数据）。
    实测确认：盘中 / 盘后 / 夜盘 / **盘前** 均已实测。
          · 盘后：ORCL 09-10 盘后发布，09-11 04:03 ET 扩展价 160.7 / 当日收盘 152.94 = +5.07%。
          · 夜盘：ORCL 夜盘 161.18 = +5.39%，与 TradingView 夜盘图 +5.41% 一致。
          · 盘前：2026-09-11 04:00–04:08 ET，ORCL/M/AAPL/CPRT/KR 的 timestamp_ext 持续刷新，
                market.status=「盘前交易」，时段判为「盘前」；M 20.55/21.51−1 = −4.46% 与接口一致。
    数据源：雪球（主，唯一覆盖夜盘 20:00–04:00 ET）→ 新浪（备，只到盘后）
            → 腾讯（备，只有常规时段）。
    返回：{ SYMBOL(大写): {tag, reactionPct, phase, price, extTime, time, src} }
    """
    now = time.time()
    if now - _REACTIONS_CACHE["t"] < 60 and _REACTIONS_CACHE["data"]:
        return _REACTIONS_CACHE["data"]

    earnings = _EARNINGS_CACHE["data"] or []
    meta = {}
    for x in earnings:
        s = str(x.get("symbol") or "").upper()
        if s and x.get("status") in ("past", "today"):
            meta[s] = x
    if not meta:
        return {}

    syms = sorted(meta.keys())
    xq = _fetch_xq_quotes(syms)
    missing = [s for s in syms if s not in xq]
    sina = _fetch_sina_us(missing) if missing else {}
    missing2 = [s for s in missing if s not in sina]

    # 最后兜底：腾讯行情（只有常规时段口径）
    tx = {}
    if missing2:
        codes = ["us" + s for s in missing2]
        for i in range(0, len(codes), 100):
            for q in _fetch_quote_batch(codes[i:i + 100]):
                c = (q.get("code") or "").lower()
                if c.startswith("us"):
                    tx[c[2:].upper()] = q

    phase_now, _et_now = _us_phase()
    result = {}
    for sym in syms:
        pct, price, src, ext_time, source = None, None, "", "", ""
        pre_release = (meta[sym].get("timeLabel") or "").strip() == "盘前"
        rel_date = (meta[sym].get("date") or "").strip()   # 财报发布日 'YYYY-MM-DD'

        rec = xq.get(sym)
        if rec and rec.get("current"):
            cur, prev = rec.get("current"), rec.get("last_close")
            cands = []
            # 常规时段那一笔：时间戳必然落在收盘后几分钟，强制标「盘中」以免误判成盘后
            if rec.get("ts_reg"):
                cands.append((rec["ts_reg"], cur, "盘中", "实时"))
            if rec.get("ts_ext") and rec.get("current_ext"):
                et = _et_of_ms(rec["ts_ext"])
                cands.append((rec["ts_ext"], rec["current_ext"], _session_of_et(et) or "盘后",
                              et.strftime("%m-%d %H:%M") + " ET" if et else ""))
            if rec.get("ts_night") and rec.get("current_night"):
                et = _et_of_ms(rec["ts_night"])
                cands.append((rec["ts_night"], rec["current_night"], "夜盘",
                              et.strftime("%m-%d %H:%M") + " ET" if et else ""))
            cands.sort(key=lambda c: c[0])
            if cands:
                _ts, price, src, ext_time = cands[-1]
                base = _reaction_base(src, pre_release, rel_date, rec.get("ts_reg"), cur, prev)
                if base and price:
                    pct = (price / base - 1) * 100
                source = "雪球"
        elif sym in sina:
            # 备源新浪只有常规 + 盘后（不含夜盘）；盘前时段如实沿用盘后值
            s2 = sina[sym]
            close, prev = s2.get("close"), s2.get("prevClose")
            if phase_now == "盘中" and close:
                price, src, ext_time, base = close, "盘中", "实时", prev
            elif s2.get("postPrice") and close:
                price, src = s2["postPrice"], "盘后"
                ext_time = s2.get("postTime") or ""
                base = prev if pre_release else close
            else:
                price, src, base = close, "收盘", prev
            if base and price:
                pct = (price / base - 1) * 100
            source = "新浪"
        elif sym in tx:
            q = tx[sym]
            pct, price = q.get("changePct"), q.get("price")
            src = "盘中" if phase_now == "盘中" else "收盘"
            source = "腾讯"

        if pct is None:
            continue
        tag = "利多" if pct > 0.1 else ("利空" if pct < -0.1 else "中性")
        result[sym] = {
            "tag": tag,
            "reactionPct": round(pct, 2),
            "phase": src,
            "price": price,
            "extTime": ext_time,
            "time": ext_time or ((tx.get(sym) or {}).get("time") or ""),
            "src": source,
        }

    _REACTIONS_CACHE["t"] = now
    _REACTIONS_CACHE["data"] = result
    return result


def get_earnings_results_reactions():
    """财报结果面板的轻量刷新：只重取「发布后涨跌」，不重抓财报数据。

    面板里的 EPS/营收缓存 15 分钟，但股价反应要跟着盘前/盘后实时变，
    所以前端用这个接口按分钟级刷新（一次新浪批量请求即可）。
    返回：{ SYMBOL: {reactionPct, tag, phase, extTime, price} }
    """
    data = _EARN_RESULTS_CACHE.get("data") or {}
    items = data.get("items") or []
    if not items:
        return {}
    try:
        rct = get_us_earnings_reactions() or {}
    except Exception:
        return {}
    out = {}
    for it in items:
        sym = (it.get("symbol") or "").upper()
        r = rct.get(sym)
        if not r:
            continue
        out[sym] = {
            "reactionPct": r.get("reactionPct"),
            "tag": r.get("tag"),
            "phase": r.get("phase"),
            "extTime": r.get("extTime"),
            "price": r.get("price"),
        }
    return out


# ---------------------------------------------------------------- 财报结果（当天已发布）

def _to_num(v):
    """把 Nasdaq 返回的 '1.58' / '$19,184,000' / '($0.35)' / '13.29' 转成 float。

    注意：Nasdaq 财报日历用括号表示负数，如 ($0.35) = -0.35。
    """
    if v is None:
        return None
    try:
        s = str(v).replace(",", "").replace("$", "").replace("%", "").strip()
        if not s or s.lower() in ("—", "-", "n/a", "na", "none", "null"):
            return None
        neg = False
        if s.startswith("(") and s.endswith(")"):
            neg, s = True, s[1:-1].strip()
        if not s:
            return None
        n = float(s)
        return -n if neg else n
    except Exception:
        return None


# ---- 财报期间工具：把 'Aug/2026' 与 '5/31/2026' 归一到 'YYYY-MM' 便于比对 ----
_MONTH_ABBR = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}


def _period_key(s):
    """'Aug/2026' -> '2026-08'；'5/31/2026' -> '2026-05'；'2026-08' -> '2026-08'。"""
    if not s:
        return None
    t = str(s).strip()
    try:
        # 形式零：已经是 YYYY-MM（东财 REPORT_DATE 截断）
        if len(t) == 7 and t[4] == "-" and t[:4].isdigit() and t[5:].isdigit():
            return t
        if "/" in t:
            # 形式一：Mon/YYYY
            a, b = t.split("/", 1)
            a, b = a.strip(), b.strip()
            if len(a) >= 3 and a[:3].lower() in _MONTH_ABBR and len(b) == 4 and b.isdigit():
                return "%s-%02d" % (b, _MONTH_ABBR[a[:3].lower()])
            # 形式二：M/D/YYYY
            parts = t.split("/")
            if len(parts) == 3 and parts[2].strip().isdigit():
                return "%s-%02d" % (parts[2].strip(), int(parts[0]))
    except Exception:
        pass
    return None


def _period_text(s):
    """'Aug/2026' / '5/31/2026' / '2026-08' -> '2026年8月'（用于展示）。"""
    k = _period_key(s)
    if not k:
        return ""
    y, m = k.split("-")
    return "%s年%d月" % (y, int(m))


def _fetch_em_financials(symbol):
    """东方财富美股 F10 利润表（单季报），返回金额统一为 **美元**。

    选它作首选来源的原因：Nasdaq 的 financials 接口在「刚发财报」时常常
    还停留在上一季（实测甲骨文 9/10 发布后仍只有 5/31 季），而东财当天就有
    最新季（2026-08-31）。同时东财是国内源，稳定性更好。

    SECUCODE 后缀：纳斯达克 .O / 纽交所 .N —— 后缀不对时接口返回空，
    因此按 .O → .N 顺序试，命中即返回。
    """
    out = {
        "ok": False, "revenueRaw": None, "netIncomeRaw": None,
        "periodEnding": None, "prevRevenueRaw": None, "prevPeriod": None,
        "secucode": None,
    }
    sym = (symbol or "").strip().upper()
    if not sym:
        return out
    base = "https://datacenter.eastmoney.com/securities/api/data/v1/get"
    for suf in (".O", ".N"):
        try:
            q = urllib.parse.urlencode({
                "reportName": "RPT_USF10_FN_INCOME",
                "columns": "ALL",
                "filter": '(SECUCODE="%s%s")' % (sym, suf),
                "pageNumber": 1,
                "pageSize": 150,
                "sortColumns": "REPORT_DATE",
                "sortTypes": -1,
                "source": "F10",
                "client": "PC",
            })
            raw = _fetch_raw(base + "?" + q, timeout=12,
                             extra_headers={"Referer": "https://emweb.securities.eastmoney.com/"},
                             pool=True)
            j = json.loads(raw.decode("utf-8", errors="replace"))
        except Exception:
            continue
        rows = ((j.get("result") or {}).get("data")) or []
        if not rows:
            continue

        def _is_usd(r):
            """只接受美元口径：VinFast（越南盾）、Endava（英镑）等按本币披露，
            混进来会出现数量级离谱的数字（VFS 曾算出 23 万亿）。
            币种不符时整只放弃东财，交给 Nasdaq 兜底。"""
            ab = (r.get("CURRENCY_ABBR") or "").strip().upper()
            if ab:
                return ab == "USD"
            return "美元" in (r.get("CURRENCY") or "")

        latest_rd = max((r.get("REPORT_DATE") or "") for r in rows)
        if not all(_is_usd(r) for r in rows if (r.get("REPORT_DATE") or "") == latest_rd):
            continue

        # 只保留单季报，避免中报/年报把数字放大
        single = [r for r in rows if (r.get("REPORT_TYPE") or "").strip() == "单季报"]
        use = single or rows
        by_period = {}
        for r in use:
            rd = (r.get("REPORT_DATE") or "")[:7]          # YYYY-MM
            item = (r.get("ITEM_NAME") or "").strip()
            if not rd:
                continue
            d = by_period.setdefault(rd, {})
            if item in ("营业收入", "主营收入"):
                if d.get("revenue") is None:
                    d["revenue"] = _to_num(r.get("AMOUNT"))
            elif item == "净利润" and d.get("netIncome") is None:
                d["netIncome"] = _to_num(r.get("AMOUNT"))
        periods = sorted([p for p in by_period if by_period[p].get("revenue") is not None],
                         reverse=True)
        if not periods:
            continue
        cur = periods[0]
        out.update({
            "ok": True,
            "secucode": sym + suf,
            "periodEnding": cur,
            "revenueRaw": by_period[cur].get("revenue"),
            "netIncomeRaw": by_period[cur].get("netIncome"),
        })
        if len(periods) > 1:
            out["prevPeriod"] = periods[1]
            out["prevRevenueRaw"] = by_period[periods[1]].get("revenue")
        return out
    return out


def _fetch_earnings_detail(symbol, cal=None):
    """抓单个美股本次发布的财报结果。

    数据源分工（重要）：
      * EPS 实际/预期 —— 取自 **财报日历** 接口。日历的 `eps` 列只有「已发布」才会填充
        （未来日期为空），且 fiscalQuarterEnding 就是本次季度，时效性最好。
      * 兜底 —— 若日历缺 EPS，才回落到 earnings-surprise 表（该表常滞后一个季度，
        仅作兜底，不作为主源）。
      * 季度营收 —— 取自 financials?frequency=2。该接口通常滞后数日，因此必须做
        「期间匹配」：只有当营收期间 == 本次发布季度时才认定为本次营收；
        不匹配则标记 revenueStale，避免把上一季的数字冒充本季。
    """
    out = {
        "eps": None, "epsForecast": None, "surprisePct": None, "epsSource": None,
        "dateReported": None, "fiscalQuarter": None, "fiscalQuarterRaw": None,
        "revenueRaw": None, "revenueText": None, "periodEnding": None,
        "prevRevenueRaw": None, "prevRevenueText": None, "prevPeriod": None,
        "revenueStale": False, "revenueSource": None, "netIncomeRaw": None,
        "revenueUnavailable": False,
    }
    sym = (symbol or "").strip().upper()
    if not sym:
        return out
    cal = cal or {}

    # 本次发布季度（日历口径）—— 注意 get_us_earnings() 已把 fiscalQuarterEnding
    # 重命名为 fiscalQuarter，两个键都兼容读取
    fqe = (cal.get("fiscalQuarterEnding") or cal.get("fiscalQuarter") or "").strip()
    if fqe:
        out["fiscalQuarterRaw"] = fqe
        out["fiscalQuarter"] = _period_text(fqe) or fqe
    want_key = _period_key(fqe)

    # 1) 主源：财报日历（eps=实际值，epsActual 为显式字段名）
    eps = _to_num(cal.get("epsActual"))
    if eps is None:
        eps = _to_num(cal.get("eps"))
    fc = _to_num(cal.get("epsForecast"))
    if eps is not None:
        out["eps"] = eps
        out["epsSource"] = "calendar"
    if fc is not None:
        out["epsForecast"] = fc

    # 2) 兜底：earnings-surprise —— 仅用于补「预期值」，以及**同季度**的实际 EPS。
    #    该表常滞后一整季（甲骨文 9/10 发布后它最新一行还是 5 月的季度），
    #    所以实际 EPS 只有在季度对得上时才采纳，绝不让旧季度数字冒充本次。
    if out["eps"] is None or out["epsForecast"] is None:
        try:
            j = fetch_json("https://api.nasdaq.com/api/company/%s/earnings-surprise" % urllib.parse.quote(sym),
                           timeout=10, pool=False)
            tbl = (j.get("data") or {}).get("earningsSurpriseTable") or {}
            rows = tbl.get("rows") or []
            if rows:
                r0 = rows[0] or {}
                fq0 = (r0.get("fiscalQtrEnd") or "").strip()
                k0 = _period_key(fq0)
                same_q = bool(k0 and want_key and k0 == want_key)
                if out["eps"] is None and same_q:
                    e0 = _to_num(r0.get("eps"))
                    if e0 is not None:
                        out["eps"] = e0
                        out["epsSource"] = "surprise"
                out["dateReported"] = (r0.get("dateReported") or "").strip() or None
                if out["epsForecast"] is None:
                    out["epsForecast"] = _to_num(r0.get("consensusForecast"))
                if not out["fiscalQuarter"] and fq0:
                    out["fiscalQuarterRaw"] = fq0
                    out["fiscalQuarter"] = _period_text(fq0) or fq0
                    want_key = want_key or k0
        except Exception:
            pass

    # 3) 超预期幅度：统一自己算，口径一致（Nasdaq 日历不给 % ）
    if out["eps"] is not None and out["epsForecast"] not in (None, 0):
        base = abs(out["epsForecast"])
        out["surprisePct"] = round((out["eps"] - out["epsForecast"]) / base * 100, 2)

    # 4) 季度营收：东财优先（更新、国内源），Nasdaq 兜底；金额统一为「美元」
    em = _fetch_em_financials(sym)
    if em.get("ok") and em.get("revenueRaw") is not None:
        out["revenueRaw"] = em["revenueRaw"]
        out["netIncomeRaw"] = em.get("netIncomeRaw")
        out["revenueSource"] = "em"
        out["periodEnding"] = em.get("periodEnding")
        out["prevRevenueRaw"] = em.get("prevRevenueRaw")
        out["prevPeriod"] = em.get("prevPeriod")
    else:
        try:
            j = fetch_json("https://api.nasdaq.com/api/company/%s/financials?frequency=2" % urllib.parse.quote(sym),
                           timeout=10, pool=False)
            inc = (j.get("data") or {}).get("incomeStatementTable") or {}
            hdr = inc.get("headers") or {}
            for row in (inc.get("rows") or []):
                if str(row.get("value1") or "").strip().lower() == "total revenue":
                    # Nasdaq 单位是「千美元」，×1000 统一成美元
                    r2 = _to_num(row.get("value2"))
                    r3 = _to_num(row.get("value3"))
                    out["periodEnding"] = hdr.get("value2")
                    out["prevPeriod"] = hdr.get("value3")
                    out["revenueRaw"] = r2 * 1000 if r2 is not None else None
                    out["prevRevenueRaw"] = r3 * 1000 if r3 is not None else None
                    out["revenueSource"] = "nasdaq"
                    break
        except Exception:
            pass

    # 5) 期间校验：营收期间若明显早于本次发布季度 → 是上一季的数字，标记 stale
    #    （前端灰色显示 + 「上季 YYYY年M月」标注，不冒充本季）。
    #    容差 1 个月：财报日历的季度标签常与真实季度末差一个月
    #    （如梅西「Jul/2026」季实际 8/1 结束、克罗格「Jul/2026」季实际 5 月结束）。
    #    若期间过于久远（>6 个月，如东财「单季报」标签只标到多年前），直接判为
    #    无法取到本季营收，不拿远古数字充数。
    rk = _period_key(out["periodEnding"])
    if want_key:
        def _mi(k):
            y, m = k.split("-")
            return int(y) * 12 + int(m)
        if not rk:
            out["revenueRaw"] = None
            out["prevRevenueRaw"] = None
            out["revenueUnavailable"] = True
        else:
            age = _mi(want_key) - _mi(rk)
            if age > 6:
                out["revenueRaw"] = None
                out["prevRevenueRaw"] = None
                out["revenueUnavailable"] = True
            elif age >= 2:
                out["revenueStale"] = True

    return out


def get_earnings_results():
    """当天已发布的美股财报结果（北京时间口径，含美东前一日盘后）。

    缓存策略与新闻一致：命中缓存立即返回，绝不阻塞前端；
    过期时先返回旧数据 + 后台刷新；无缓存时返回 loading 占位 + 触发后台抓取。
    """
    now = time.time()
    cached = _EARN_RESULTS_CACHE["data"]
    age = now - _EARN_RESULTS_CACHE["t"]

    if cached and age < EARN_RESULTS_TTL:
        return cached
    if cached:
        _refresh_earnings_results_async()
        return cached

    # 完全没有缓存：立即触发后台抓取，本次返回 loading 占位
    _refresh_earnings_results_async()
    from datetime import datetime as _dt
    return {
        "date": beijing_now().strftime("%Y-%m-%d"),
        "asOf": time.strftime("%Y-%m-%d %H:%M:%S"),
        "count": 0, "releasedCount": 0, "items": [], "loading": True,
    }


def _refresh_earnings_results_async():
    """后台线程刷新财报结果缓存（不阻塞请求）。"""
    import threading
    if _EARN_RESULTS_CACHE.get("refreshing"):
        return
    _EARN_RESULTS_CACHE["refreshing"] = True

    def _run():
        try:
            data = _build_earnings_results()
            _EARN_RESULTS_CACHE["t"] = time.time()
            _EARN_RESULTS_CACHE["data"] = data
        except Exception as e:
            print("[earn-results] refresh error:", e, file=sys.stderr)
        finally:
            _EARN_RESULTS_CACHE["refreshing"] = False

    threading.Thread(target=_run, daemon=True).start()


def _earn_results_warm_loop():
    """财报结果后台预热线程：启动即抓一次，之后每 3 分钟刷新（TTL 10 分钟兜底）。

    实时性要求：新财报发布后最多 ~3 分钟进入缓存（前端再 2 分钟轮询展示，
    最坏 ~5 分钟内上屏置顶）。一轮完整重建约 25-60s（约 80 标的 / 并发 8），
    3 分钟间隔占空比可接受。
    """
    import threading
    time.sleep(3)   # 等服务完全起来，避免和启动时的其他预热抢网络
    while True:
        try:
            if not _EARN_RESULTS_CACHE.get("refreshing"):
                _EARN_RESULTS_CACHE["refreshing"] = True
                try:
                    data = _build_earnings_results()
                    _EARN_RESULTS_CACHE["t"] = time.time()
                    _EARN_RESULTS_CACHE["data"] = data
                finally:
                    _EARN_RESULTS_CACHE["refreshing"] = False
        except Exception as e:
            print("[earn-results-warm] error:", e, file=sys.stderr)
        time.sleep(180)


def _et_now():
    """当前美东时间（naive datetime，EDT=UTC-4 / EST=UTC-5）。

    夏令时粗略判定：3月第2个周日 ~ 11月第1个周日为 EDT，覆盖财报季足够精确。
    """
    from datetime import datetime, timedelta
    u = datetime.utcnow()

    def _nth_sun(y, m, n):
        d0 = datetime(y, m, 1)
        return 1 + (6 - d0.weekday()) % 7 + (n - 1) * 7

    off = -5
    if u.month in (4, 5, 6, 7, 8, 9, 10):
        off = -4
    elif u.month == 3 and (u.day > _nth_sun(u.year, 3, 2)
                           or (u.day == _nth_sun(u.year, 3, 2) and u.hour >= 7)):
        off = -4
    elif u.month == 11 and (u.day < _nth_sun(u.year, 11, 1)
                            or (u.day == _nth_sun(u.year, 11, 1) and u.hour < 6)):
        off = -4
    return u + timedelta(hours=off)


def _release_window_passed(cal):
    """预约发布时点是否已过（美东时钟）——「已发布」的时间窗兜底判定。

    背景：Nasdaq 日历的 epsActual 在部分公司发布后迟迟不回填（如 Kroger 2026-09-11
    盘前发布后整天为 null），单靠 `released = eps is not None` 会把已发布公司藏起来。
    规则：
      * 发布日已整体过去 → 已发布；
      * 盘前发布 → 当日 07:00 ET 后视为已发布（主流盘前发布集中在 06:00-07:30）；
      * 盘后/时间未定 → 当日 20:30 ET 后视为已发布。
    误伤面：公司若推迟发布，会提前显示为「已发布（EPS 待确认）」，可接受。
    """
    d = str((cal or {}).get("date") or "")
    try:
        from datetime import datetime
        rep_day = datetime(int(d[0:4]), int(d[5:7]), int(d[8:10])).date()
    except Exception:
        return False
    now = _et_now()
    if now.date() > rep_day:
        return True
    if now.date() < rep_day:
        return False
    if (cal.get("timeLabel") or "").strip() == "盘前":
        return now.hour >= 7
    return now.hour > 20 or (now.hour == 20 and now.minute >= 30)


def _build_earnings_results():
    """实际抓取并组装财报结果（由缓存层/预热线程调用）。

    流程：
      1. 从既有财报日历缓存里取「北京昨天 / 今天 / 明天」的条目（覆盖美股盘后跨时差；
         明天条目先以「待发布」预告展示，发布时点一到自动转为已发布并置顶）；
      2. 并发抓每家公司的实际财报数据（EPS 实际/预期/超预期 + 季度营收）；
      3. 用腾讯行情标注发布后的股价反应（利多 / 利空 / 中性）；
      4. 排序：已发布的在前（新发布的置顶，按首次检出时间倒序），其余按市值。
    """
    from datetime import timedelta as _td
    today = beijing_now().date()
    yday = (today - _td(days=1)).isoformat()
    tmrw = (today + _td(days=1)).isoformat()
    keep_dates = {today.isoformat(), yday, tmrw}

    earnings = get_us_earnings() or []
    targets = []
    seen = set()
    for e in earnings:
        d = e.get("date")
        sym = (e.get("symbol") or "").strip().upper()
        if not d or not sym or sym in seen:
            continue
        # 只要窗口内的：北京昨天 + 今天 + 明天（明天的 status 是 upcoming，仅预告）
        if d not in keep_dates:
            continue
        if e.get("status") not in ("today", "past", "upcoming"):
            continue
        seen.add(sym)
        targets.append(e)

    if not targets:
        return {"date": today.isoformat(), "asOf": time.strftime("%Y-%m-%d %H:%M:%S"),
                "count": 0, "releasedCount": 0, "items": []}

    # 并发抓详情（每个公司 2 个请求，限流 8 并发）
    details = {}
    try:
        with ThreadPoolExecutor(max_workers=8) as pool:
            futs = {pool.submit(_fetch_earnings_detail, x["symbol"], x): x["symbol"] for x in targets}
            for f, sym in futs.items():
                try:
                    details[sym] = f.result()
                except Exception:
                    details[sym] = {}
    except Exception:
        details = {}

    # 发布后股价反应（复用既有逻辑，腾讯行情）
    try:
        reactions = get_us_earnings_reactions() or {}
    except Exception:
        reactions = {}

    items = []
    for e in targets:
        sym = (e.get("symbol") or "").strip().upper()
        det = details.get(sym) or {}
        rct = reactions.get(sym) or {}

        eps = det.get("eps")
        eps_fc = det.get("epsForecast")
        surprise = det.get("surprisePct")
        last_eps = _to_num(e.get("lastYearEPS"))
        eps_yoy = None
        if eps is not None and last_eps not in (None, 0):
            eps_yoy = round((eps - last_eps) / abs(last_eps) * 100, 1)

        rev_raw = det.get("revenueRaw")
        prev_rev = det.get("prevRevenueRaw")
        rev_qoq = None
        if rev_raw is not None and prev_rev not in (None, 0):
            rev_qoq = round((rev_raw - prev_rev) / abs(prev_rev) * 100, 1)

        day_label = ("今日" if e.get("date") == today.isoformat()
                     else ("昨晚" if e.get("date") == yday else "明天"))

        # 已发布判定：
        #   ① 日历 eps 列填充了实际值（权威，能算超预期幅度）；
        #   ② 兜底：预约发布时点已过（美东时钟）→ 视为已发布但 EPS 待确认。
        #      Nasdaq 日历常延迟回填实际 EPS（Kroger 2026-09-11 盘前发布后整天不回填），
        #      不兜底的话已发布公司会一直被「已发布」过滤器隐藏。
        released = (eps is not None)
        eps_pending = False
        if not released and _release_window_passed(e):
            released = True
            eps_pending = True

        # 首次检出「已发布」的时间戳：用于新发布置顶排序（内存态，重启后统一重算，
        # 此时退化为按市值排，随后新发布会按检出先后浮动到顶部）
        released_at = None
        if released:
            released_at = _RELEASED_SEEN.get(sym) or time.time()
            _RELEASED_SEEN[sym] = released_at

        # 营收期间不匹配时，标记为「上季」数据，避免冒充本次
        rev_stale = bool(det.get("revenueStale"))

        items.append({
            "symbol": sym,
            "name": e.get("name") or "",
            "cnName": e.get("cnName") or "",
            "marketCap": e.get("marketCap") or "",
            "timeLabel": e.get("timeLabel") or "",
            "date": e.get("date"),
            "dayLabel": day_label,
            "fiscalQuarter": det.get("fiscalQuarter") or e.get("fiscalQuarter") or "",
            "fiscalQuarterRaw": det.get("fiscalQuarterRaw") or "",
            "dateReported": det.get("dateReported"),
            "eps": eps,
            "epsForecast": eps_fc,
            "epsSource": det.get("epsSource"),
            "surprisePct": surprise,
            "epsYoY": eps_yoy,
            "lastYearEPS": e.get("lastYearEPS"),
            "revenueText": det.get("revenueText"),
            "revenueRaw": rev_raw,
            "revenueQoQ": rev_qoq,
            "revenueStale": rev_stale,
            "revenueUnavailable": bool(det.get("revenueUnavailable")),
            "revenueSource": det.get("revenueSource"),
            "netIncomeRaw": det.get("netIncomeRaw"),
            "revenuePeriod": _period_text(det.get("periodEnding")) if det.get("periodEnding") else "",
            "periodEnding": det.get("periodEnding"),
            "reactionPct": rct.get("reactionPct"),
            "reactionPhase": rct.get("phase") or "",
            "reactionTime": rct.get("extTime") or "",
            "price": rct.get("price"),
            "tag": rct.get("tag"),
            "epsPending": eps_pending,
            "releasedAt": released_at,
            "released": released,
            "beat": (released and surprise is not None and surprise > 0),
        })

    def _cap(v):
        s = str(v or "").upper().replace("$", "").replace(",", "").strip()
        mult = 1.0
        if s.endswith("T"):
            mult, s = 1e12, s[:-1]
        elif s.endswith("B"):
            mult, s = 1e9, s[:-1]
        elif s.endswith("M"):
            mult, s = 1e6, s[:-1]
        try:
            return float(s) * mult
        except Exception:
            return 0.0

    # 与上一轮缓存合并：日历源偶尔抖动（同一日期两次抓取条目数会差十几行，
    # 已展示的公司可能瞬间消失）。上一轮仍在窗口内的条目若本轮没抓到，原样补回，
    # 避免面板条目来回闪烁；等下一轮源恢复时会自然被新数据替换。
    try:
        old_items = (_EARN_RESULTS_CACHE.get("data") or {}).get("items") or []
    except Exception:
        old_items = []
    have = {x["symbol"] for x in items}
    for o in old_items:
        sym_o = (o.get("symbol") or "").strip().upper()
        if not sym_o or sym_o in have or o.get("date") not in keep_dates:
            continue
        if o.get("releasedAt"):
            _RELEASED_SEEN.setdefault(sym_o, o["releasedAt"])
        items.append(o)
        have.add(sym_o)

    # 清理已不在窗口内的标的，避免长期累积
    for k in list(_RELEASED_SEEN.keys()):
        if k not in have:
            _RELEASED_SEEN.pop(k, None)

    # 排序：已发布在前（**新发布置顶**：按首次检出时间倒序）→ 市值从大到小
    #       → 盘后 → 盘前 → 时间未定 → 超预期幅度
    _time_rank = {"盘后": 0, "盘前": 1, "时间未定": 2}
    items.sort(key=lambda x: (
        0 if x["released"] else 1,
        -(x["releasedAt"] or 0),
        -_cap(x["marketCap"]),
        _time_rank.get((x.get("timeLabel") or "").strip(), 3),
        -(x["surprisePct"] if x["surprisePct"] is not None else -999),
    ))

    return {
        "date": today.isoformat(),
        "asOf": time.strftime("%Y-%m-%d %H:%M:%S"),
        "count": len(items),
        "releasedCount": sum(1 for x in items if x["released"]),
        "items": items,
    }


def get_ipo_calendar():
    """打新日历（东方财富数据中心 RPT_IPO_CALENDAR）。

    覆盖 A 股新股与可转债的申购、上市、中签、缴款等事件。
    """
    global _A_SHARE_IPO_CACHE
    now = time.time()
    if now - _A_SHARE_IPO_CACHE["t"] < 180 and _A_SHARE_IPO_CACHE["data"]:
        return _A_SHARE_IPO_CACHE["data"]
    from datetime import datetime, timedelta
    today = datetime.now().strftime("%Y-%m-%d")
    future = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")
    filt = f"(TRADE_DATE>='{today}')(TRADE_DATE<='{future}')"
    url = (
        "https://datacenter-web.eastmoney.com/api/data/v1/get"
        "?reportName=RPT_IPO_CALENDAR"
        "&columns=ALL"
        "&pageSize=500"
        "&pageNumber=1"
        "&sortColumns=TRADE_DATE,SECURITY_CODE"
        "&sortTypes=1,1"
        "&filter=" + urllib.parse.quote(filt)
    )
    out = []
    try:
        j = fetch_json(url)
        rows = j.get("result", {}).get("data", []) or []
        for r in rows:
            out.append({
                "code": r.get("SECURITY_CODE", ""),
                "name": r.get("SECURITY_NAME_ABBR", ""),
                "date": (r.get("TRADE_DATE") or "").split()[0],
                "type": r.get("DATE_TYPE", ""),
                "market": r.get("SECURITY_TYPE", ""),
            })
    except Exception:
        out = []
    _A_SHARE_IPO_CACHE = {"t": now, "data": out}
    return out


def _load_ipo_investing_snapshot():
    """读取本地快照 ipo_investing.json，作为实时抓取失败时的兜底。"""
    try:
        with open(os.path.join(BASE, "ipo_investing.json"), encoding="utf-8") as f:
            j = json.load(f)
        return j.get("data", []) or []
    except Exception:
        return []


def get_ipo_calendar_investing():
    """IPO 日历（港股 / 美股 / 国际）。

    原数据源为 investing.com（境外），已按要求移除；现仅使用本地快照
    ipo_investing.json 作为兜底，不发起任何境外请求。
    """
    return _load_ipo_investing_snapshot()


def _load_world_indices_snapshot():
    """读取 world_indices.json 快照兜底。"""
    try:
        with open(os.path.join(BASE, "world_indices.json"), encoding="utf-8") as f:
            return json.load(f).get("data", {})
    except Exception:
        return {}


def get_world_indices():
    """获取世界指数全表，返回 {slug: {...}}。

    原数据源为 investing.com（境外），已按要求移除；现仅使用本地快照
    world_indices.json（按 investing.com 的 slug 键组织的最后抓取结果），
    不发起任何境外请求。
    """
    now = time.time()
    cached = _WORLD_INDICES_CACHE["data"]
    if cached is not None and now - _WORLD_INDICES_CACHE["t"] < WORLD_INDICES_TTL:
        return cached
    data = _load_world_indices_snapshot()
    _WORLD_INDICES_CACHE["t"] = now
    _WORLD_INDICES_CACHE["data"] = data
    return data


def _idx_quote(code, info):
    """把 investing.com 世界指数数据构造为统一 quote dict。"""
    last = info.get("last")
    change = info.get("change") or 0
    changePct = info.get("changePct") or 0
    prev = last - change if last is not None and change is not None else None
    return {
        "code": code,
        "name": info.get("name") or code,
        "symbol": code,
        "market": "index",
        "currency": "USD",
        "price": last,
        "prevClose": prev,
        "open": None,
        "high": info.get("high"),
        "low": info.get("low"),
        "change": change,
        "changePct": changePct,
        "volume": None,
        "amount": None,
        "turnover": None,
        "pe": None,
        "pb": None,
        "mktcap": None,
        "amplitude": None,
        "ytd": None,
        "category": "",
        "sector": "",
        "industry": "",
        "time": None,
        "bids": [],
        "asks": [],
    }


def get_report_calendar():
    """财报预约披露日历（当前财报季尚未披露的部分）"""
    from datetime import datetime
    today = datetime.now().strftime("%Y-%m-%d")
    # 当前处于 2026 半年报披露窗口（REPORT_DATE=2026-06-30）
    report_date = "2026-06-30"
    filt = f"(REPORT_DATE='{report_date}')(FIRST_APPOINT_DATE>='{today}')"
    url = (
        "https://datacenter-web.eastmoney.com/api/data/v1/get"
        "?reportName=RPT_PUBLIC_BS_APPOIN"
        "&columns=ALL"
        "&pageSize=500"
        "&pageNumber=1"
        "&sortColumns=FIRST_APPOINT_DATE,SECURITY_CODE"
        "&sortTypes=1,1"
        "&filter=" + urllib.parse.quote(filt)
    )
    try:
        j = fetch_json(url)
        rows = j.get("result", {}).get("data", []) or []
        out = []
        for r in rows:
            out.append({
                "code": r.get("SECURITY_CODE", ""),
                "name": r.get("SECURITY_NAME_ABBR", ""),
                "appointDate": (r.get("FIRST_APPOINT_DATE") or "").split()[0],
                "reportDate": (r.get("REPORT_DATE") or "").split()[0],
                "reportType": r.get("REPORT_TYPE_NAME", ""),
                "market": r.get("TRADE_MARKET", ""),
            })
        return out
    except Exception:
        return []


_TRANS_CACHE = {}      # md5(text) -> (t, zh)；同一句话（新闻/推文）只花一次配额
_TRANS_TTL = 24 * 3600
_TRANS_DAILY_CHARS = 40000    # MyMemory 匿名额度按字符计，每日上限保护（超限返回原文）
_TRANS_BUDGET = {"day": "", "chars": 0}
_TRANS_BUDGET_LOCK = threading.Lock()


def translate_en_to_zh(text):
    """调用 MyMemory 免费接口把英文翻译成中文；失败或超时时返回原文。

    - 24h 磁盘缓存：轮询每 60s 重绘一次列表，没有缓存的话同一批推文会反复烧配额。
    - 摘掉 t.co 短链（翻出来是乱码），但**保留换行**——新闻翻译靠 \n 拆标题/摘要。
    - 每日字符配额：MyMemory 匿名额度有限，超额后直接返回原文，不再打上游。
    """
    if not text:
        return text
    try:
        from urllib.parse import quote
        q = re.sub(r"https?://t\.co/\w+", " ", text[:1200])
        q = re.sub(r"[ \t\r\f\v]+", " ", q).strip() or text[:1200]
        key = hashlib.md5(q.encode("utf-8")).hexdigest()
        now = time.time()
        hit = _TRANS_CACHE.get(key)
        if hit and now - hit[0] < _TRANS_TTL:
            return hit[1]
        if not _trans_budget_left(len(q)):
            return q                      # 今日配额用尽，返回原文（前端会显示"稍后"或原文）
        url = f"https://api.mymemory.translated.net/get?q={quote(q)}&langpair=en|zh-CN"
        j = fetch_json(url, timeout=10, pool=False)
        zh = ""
        if j and j.get("responseStatus") == 200:
            zh = (j.get("responseData", {}) or {}).get("translatedText", "") or ""
        if not zh:
            return q
        if len(_TRANS_CACHE) > 600:
            _TRANS_CACHE.clear()
        _TRANS_CACHE[key] = (now, zh)
        _trans_spend(len(q))
        return zh
    except Exception:
        pass
    return text[:1200]


def _trans_day() -> str:
    return time.strftime("%Y%m%d")


def _trans_budget_left(n) -> bool:
    """当日字符预算是否还够用（MyMemory 匿名额度按字符计）。"""
    with _TRANS_BUDGET_LOCK:
        if _TRANS_BUDGET.get("day") != _trans_day():
            _TRANS_BUDGET.update({"day": _trans_day(), "chars": 0})
        return _TRANS_BUDGET["chars"] + n <= _TRANS_DAILY_CHARS


def _trans_spend(n):
    with _TRANS_BUDGET_LOCK:
        if _TRANS_BUDGET.get("day") != _trans_day():
            _TRANS_BUDGET.update({"day": _trans_day(), "chars": 0})
        _TRANS_BUDGET["chars"] += n


def translate_batch(texts):
    """批量翻译（并发 4 路）：返回与入参等长的中文列表，失败项回落原文。

    前端自动翻译走这里：单条 0.9~3.2s，串行 60 条要 1 分多钟；并发后约 1/4 时间。
    命中 24h 缓存的条目几乎瞬时返回，所以轮询重绘几乎不花钱。
    """
    items = [str(t or "")[:1200] for t in (texts or [])][:20]
    if not items:
        return {"ok": True, "data": []}
    out = [""] * len(items)

    def job(pair):
        i, t = pair
        try:
            out[i] = translate_en_to_zh(t)
        except Exception:
            out[i] = t
    try:
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(job, list(enumerate(items))))
    except Exception:
        for i, t in enumerate(items):
            if not out[i]:
                out[i] = t
    with _TRANS_BUDGET_LOCK:
        left = _TRANS_BUDGET.get("chars", 0) < _TRANS_DAILY_CHARS
    return {"ok": True, "data": out, "budget": left}


# ---------------------------------------------------------------- 美股个股消息（SEC 公告流）
# 东财美股公告接口（ann_type=U）：每条自带 stock_code + 中文标题「名称|类型：描述」，
# 国内源、免 key、单次可取 100 条。Form 3/4/5 + 144 属内部人交易（占八成以上），默认折叠。
_ANN_API = ("https://np-anotice-stock.eastmoney.com/api/security/ann?cb=cb&sr=-1"
            "&page_size=%d&page_index=%d&ann_type=U&client_source=web&f_node=0")
_ANN_TTL = 600
_ANN_CACHE = {"t": 0, "data": [], "stats": {}}

# 重要度分级：8-K 重大事件 > 融资/代理 > 大股东持股 > 内部人交易（噪音）
_ANN_WEIGHT = [
    (("8-K", "6-K", "20-F", "40-F"), 0, "8-K", "重大事件"),
    (("10-Q", "10-K", "8-A12B", "CERT", "EFFECT"), 1, "定期报告", "定期报告"),
    (("424B", "S-1", "S-3", "F-1", "424B2", "424B3", "424B4", "424B5", "FWP"), 2, "发行融资", "发行融资"),
    (("DEF 14A", "PRE 14A", "DEFA14A", "DEF 13D"), 3, "股东投票", "股东投票"),
    (("SC 13G", "SC 13D", "13G", "13D"), 4, "大股东持股", "大股东持股"),
    (("144",), 6, "内部人拟售", "内部人交易"),
    (("4", "3", "5"), 7, "内部人持股变动", "内部人交易"),
]


# 8-K 子条款 → 中文（否则标题只有干巴巴的「8-K：重大事件」，信息量为零）
_ANN_ITEM_CN = {
    "1.01": "签署重大协议", "1.02": "终止重大协议", "1.03": "破产或被接管",
    "2.01": "完成收购", "2.02": "业绩发布", "2.03": "新增重大债务",
    "2.04": "触发加速条款", "2.05": "退出重组成本", "2.06": "重大资产减值",
    "3.01": "退市通知", "3.02": "未登记股权出售", "3.03": "证券条款修改",
    "4.01": "更换会计师事务所", "4.02": "前期财报不可依赖", "5.01": "股本变动",
    "5.02": "董事/高管变动", "5.03": "公司章程修订", "5.04": "投票权变动",
    "5.07": "股东投票结果", "7.01": "临时信息披露", "8.01": "其他重大事项",
    "9.01": "财务报表与附件",
}


def _ann_classify(cols):
    """按公告类型判定重要度，返回 (weight, 类型标签, 大类, 子项中文)。"""
    joined = " ".join(cols)
    for keys, w, label, cat in _ANN_WEIGHT:
        for k in keys:
            if re.search(r"(^|\s|/)%s(\s|$|/|[0-9])" % re.escape(k), joined):
                subs = []
                for it in sorted(set(re.findall(r"(\d+\.\d+)", joined))):
                    if it in _ANN_ITEM_CN:
                        subs.append(_ANN_ITEM_CN[it])
                return w, label, cat, subs
    return 5, "其他公告", "其他", []


def get_us_announcements(force=False):
    """美股个股公告消息：返回 [{code,name,title,type,cat,weight,date,url}]（按重要度+日期排序）。"""
    now = time.time()
    if not force and _ANN_CACHE["data"] and now - _ANN_CACHE["t"] < _ANN_TTL:
        return {"ok": True, "data": _ANN_CACHE["data"], "stats": _ANN_CACHE["stats"],
                "updatedAt": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(_ANN_CACHE["t"]))}
    out, seen = [], set()
    for page in (1, 2):
        try:
            t = fetch(_ANN_API % (100, page), timeout=12, extra_headers={"Referer": "https://data.eastmoney.com/"})
            m = re.search(r"^\w+\((.*)\)\s*;?\s*$", t.strip(), re.S)
            j = json.loads(m.group(1) if m else t)
            rows = ((j or {}).get("data") or {}).get("list") or []
        except Exception:
            continue
        for r in rows:
            art = r.get("art_code") or ""
            if not art or art in seen:
                continue
            seen.add(art)
            codes = r.get("codes") or []
            if not codes:
                continue
            c = codes[0]
            code = c.get("stock_code") or ""
            if not code:
                continue
            name = c.get("short_name") or code
            cols = [(x.get("column_name") or "") for x in (r.get("columns") or [])]
            w, label, cat, subs = _ann_classify(cols)
            tc = r.get("title_ch") or r.get("title") or ""
            # title_ch 形如「名称|类型：描述-细节」，去掉重复的公司名前缀
            detail = tc.split("|", 1)[1] if "|" in tc else tc
            head = detail.split("：", 1)[0] if "：" in detail else ""
            # 东财的 8-K 中文标题只给「重大事件」这种泛化词，用子条款补出可读描述
            if subs:
                detail = (head or label) + "：" + "、".join(subs)
            out.append({
                "code": code, "symbol": code, "name": name,
                "title": detail.strip(), "titleEn": (r.get("title") or "").strip(),
                "type": label, "cat": cat, "weight": w,
                "date": (r.get("notice_date") or "")[:10],
                "ts": int(time.mktime(time.strptime((r.get("sort_date") or r.get("notice_date") or "")[:19].strip(), "%Y-%m-%d %H:%M:%S"))) if (r.get("sort_date") or "")[:4].isdigit() else 0,
                "url": "https://data.eastmoney.com/notices/detail/%s/%s.html" % (code, art),
            })
    # 消息流按「时间倒序」优先（同日内再按重要度），否则旧公告会压在新消息上面
    out.sort(key=lambda x: (-(x["ts"] or 0), x["weight"]))
    stats = {
        "total": len(out),
        "stocks": len(set(x["code"] for x in out)),
        "major": sum(1 for x in out if x["weight"] <= 1),
        "insider": sum(1 for x in out if x["weight"] >= 6),
    }
    _ANN_CACHE.update({"t": now, "data": out, "stats": stats})
    return {"ok": True, "data": out, "stats": stats,
            "updatedAt": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(now))}


def get_market_news(force=False):
    """新闻接口（带缓存 + 后台预热）。命中缓存立即返回，绝不阻塞前端。"""
    now = time.time()
    cache = _NEWS_CACHE
    # 1) 命中热缓存：最快路径
    if not force and cache["data"] and now - cache["t"] < NEWS_TTL:
        return cache["data"]
    # 2) 已有线程在刷新：直接返回现有缓存（可能为空），避免阻塞 + 并发重复抓取
    if cache["refreshing"]:
        return cache["data"] or []
    # 3) 抢到刷新权
    with _NEWS_LOCK:
        if cache["refreshing"]:
            return cache["data"] or []
        if cache["data"] and now - cache["t"] < NEWS_TTL:
            return cache["data"]
        cache["refreshing"] = True
    try:
        data = _fetch_market_news()
        cache["t"] = time.time()
        cache["data"] = data
    except Exception:
        pass
    finally:
        cache["refreshing"] = False
    return cache["data"] or []


def _news_warm_loop():
    """后台定时刷新新闻缓存，使接口永远命中热缓存。"""
    while True:
        try:
            get_market_news()
        except Exception:
            pass
        time.sleep(30)


def _news_time_key(t):
    """把各源时间统一成可比较的 'MM-DD HH:MM' 排序键。

    源格式：东财/新浪 '2026-08-22 12:49:12'、RSS '08-22 12:50'、
    财报合成 '2026-08-22 16:00'。解析失败返回空串（排底部）。
    """
    if not t:
        return ""
    m = re.match(r"\d{4}-(\d{2}-\d{2}) (\d{2}:\d{2})", str(t))
    if m:
        return m.group(1) + " " + m.group(2)
    m = re.match(r"(\d{2}-\d{2} \d{2}:\d{2})", str(t))
    if m:
        return m.group(1)
    m = re.match(r"(\d{2}:\d{2})(?::\d{2})?$", str(t).strip())
    if m:
        # 只有时刻：视为今天
        return time.strftime("%m-%d ") + m.group(1)
    return ""


def _fetch_market_news():
    """多源市场消息抓取实现（内部）：东财7x24 + 新浪 + 英为财情RSS + Nasdaq ETF。"""
    from datetime import datetime, timedelta
    now = time.time()

    def fetch_em(column, label):
        url = (
            "https://np-weblist.eastmoney.com/comm/web/getFastNewsList"
            f"?client=web&biz=web_724&fastColumn={column}&sortEnd=&pageSize=200"
            f"&req_trace={int(now * 1000)}"
        )
        try:
            j = fetch_json(url)
            rows = (j.get("data") or {}).get("fastNewsList", []) or []
            return [(r.get("showTime", ""), r.get("title", ""), r.get("summary", ""), label)
                    for r in rows if r.get("title") or r.get("summary")]
        except Exception:
            return []

    def fetch_sina():
        """新浪财经7x24（综合，从中挑美股/宏观相关）"""
        url = "https://zhibo.sina.com.cn/api/zhibo/feed?page=1&page_size=60&zhibo_id=152&tag_id=0&dire=1&dpc=1"
        try:
            j = fetch_json(url)
            feed = (((j.get("result") or {}).get("data") or {}).get("feed") or {}).get("list", []) or []
            out = []
            for x in feed:
                text = (x.get("rich_text") or "").strip()
                if not text:
                    continue
                # 去掉 HTML 标签
                text = re.sub(r"<[^>]+>", "", text)
                m = re.match(r"【([^】]+)】", text)
                if m:
                    title = m.group(1)
                    summary = text[m.end():].strip()
                else:
                    title = text[:80]
                    summary = text
                out.append((x.get("create_time", ""), title, summary, "新浪"))
            return out
        except Exception:
            return []

    def fetch_rss(url, label):
        """通用 RSS 抓取：英为财情 / Nasdaq 等，解析 title + pubDate + description。"""
        try:
            text = _fetch_raw(url,
                              timeout=10,
                              extra_headers={"User-Agent": "Mozilla/5.0"},
                              pool=False).decode("utf-8", errors="ignore")
            items = re.findall(
                r"<item>.*?<title>(.*?)</title>.*?<pubDate>(.*?)</pubDate>.*?<description>(.*?)</description>.*?</item>",
                text, re.DOTALL | re.IGNORECASE)
            out = []
            from datetime import datetime
            for title, pub, desc in items:
                title = re.sub(r"<!\[CDATA\[|\]\]>", "", title).strip()
                desc = re.sub(r"<!\[CDATA\[|\]\]>", "", desc).strip()
                pub = pub.strip()
                t = ""
                try:
                    dt = datetime.strptime(pub, "%a, %d %b %Y %H:%M:%S %z")
                    t = dt.strftime("%m-%d %H:%M")
                except Exception:
                    pass
                out.append((t, title, desc, label))
            return out
        except Exception:
            return []

    # 并发抓取（东财 fastColumn=7 美股栏目已失效，改用 105 国际要闻补美股/宏观）
    all_items = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = [
            pool.submit(fetch_em, 102, "东财"),
            pool.submit(fetch_em, 105, "东财国际"),
            pool.submit(fetch_sina),
            pool.submit(fetch_rss, "https://cn.investing.com/rss/news_25.rss", "英为财情"),
            pool.submit(fetch_rss, "https://cn.investing.com/rss/news_14.rss", "英为财情宏观"),
            pool.submit(fetch_rss, "https://www.nasdaq.com/feed/rssoutbound?category=ETFs", "Nasdaq ETF"),
        ]
        for f in futures:
            try:
                all_items.extend(f.result())
            except Exception:
                pass

    # 按标题去重、按时间倒序
    seen = set()
    out = []
    for t, title, summary, src in all_items:
        key = (title or "")[:45]
        if not key or key in seen:
            continue
        seen.add(key)
        out.append({"time": t, "title": title, "summary": summary, "source": src})
    # 统一时间键排序：东财/新浪完整日期、RSS MM-DD、财报合成时间公平混排
    out.sort(key=lambda x: _news_time_key(x["time"]), reverse=True)

    # 标记重要程度
    us_keywords = ["美股", "道琼斯", "纳斯达克", "标普", "中概股", "盘前", "盘后", "美股收盘", "美股开盘",
                   "ETF", "基金", "持仓", "资金流入", "资金流出", "现金流", "资产配置", "被动投资"]
    core_keywords = [
        # 全球央行 / 货币政策 / 宏观数据
        "央行", "美联储", "欧央行", "英国央行", "日本央行", "利率决议",
        "加息", "降息", "降准", "量化宽松", "缩表", "扩表",
        "非农", "CPI", "PPI", "GDP", "PMI", "通胀", "通缩", "失业率",
        "MLF", "LPR", "流动性",
        # 外汇 / 加密
        "美元", "欧元", "英镑", "日元", "人民币", "汇率", "外汇", "美元指数",
        "离岸人民币", "在岸人民币", "比特币", "以太坊", "加密货币", "BTC", "ETH",
        # 市场层面
        "港股", "恒生指数", "恒生科技", "A股", "沪指", "深成指", "创业板",
        "科创板", "北交所", "MSCI", "富时罗素", "指数调整", "大盘", "股市",
        # 政策 / 监管 / 财政
        "财政部", "发改委", "商务部", "国务院", "金融监管", "证监会", "重大政策",
        "印花税", "汇金", "证金", "国家队", "平准基金",
        # 地缘政治 / 大宗商品
        "中美", "关税", "贸易", "谈判", "协议", "制裁", "脱钩",
        "俄乌", "中东", "巴以", "冲突", "地缘", "战争", "紧张",
        "原油", "黄金", "白银", "铜", "大宗商品",
        # 重磅 / 突发 / 危机
        "重大", "重磅", "突发", "超预期", "不及预期", "紧急", "危机", "崩盘", "暴涨", "暴跌",
    ]
    strong_keywords = [
        "央行", "美联储", "欧央行", "利率决议", "加息", "降息", "CPI", "非农",
        "中美", "关税", "贸易", "地缘", "冲突", "战争", "俄乌", "中东", "制裁",
        "重大政策", "重磅", "突发", "危机", "崩盘",
    ]
    # 会降低重要度但不会直接过滤的噪音词
    soft_noise = ["融资", "天使轮", "A轮", "B轮", "C轮", "D轮", "定增", "配股",
                  "中标", "签约", "订单", "合同", "交付"]
    hard_noise = ["研报", "评级", "目标价", "附股", "名单", "曝光", "亮相",
                  "破纪录", "上线", "正式版"]

    def is_important(title, summary=""):
        t = (title or "") + " " + (summary or "")
        title_only = title or ""
        # 美股/中概股 相关直接保留（美股用户核心诉求）
        if any(k in title_only for k in us_keywords):
            return True
        # 必须命中核心宏观词
        if not any(k in title_only for k in core_keywords):
            return False
        # 强信号词直接保留
        if any(k in t for k in strong_keywords):
            return True
        # 命中硬噪音过滤
        if any(k in t for k in hard_noise):
            return False
        # 命中软噪音，但只要同时是宏观/市场消息仍保留
        if any(k in t for k in soft_noise):
            # 软噪音+宏观关键词保留
            return any(k in title_only for k in core_keywords[:60])
        return True

    for item in out:
        # Nasdaq ETF 来源为英文标题，匹配不到中文关键词，直接标记为重要以保证可见
        item["important"] = is_important(item["title"], item["summary"]) or item["source"] in ("Nasdaq ETF",)

    # 混入美股财报日历快讯（今日 / 未来7天 / 过去2天）
    # 关键修复：time 字段统一改为「今天日期 + hour」，让财报和今天的市场消息
    # 自然按时间混合排在一起，而不会被未来日期顶到列表顶部盖住市场新闻。
    # title 里仍保留具体日期（如「08-25 将发布 ...」），不影响用户查看。
    try:
        today_dt = datetime.now()
        today_str = today_dt.strftime("%Y-%m-%d")
        earnings = get_us_earnings()
        earn_news = []
        for e in (earnings or []):
            date = e.get("date")
            symbol = e.get("symbol")
            if not date or not symbol:
                continue
            try:
                d = datetime.strptime(date, "%Y-%m-%d")
            except Exception:
                continue
            days = (today_dt - d).days
            # 未来7天、今日、过去2天
            if days < -7 or days > 2:
                continue
            status = e.get("status", "")
            if status == "today":
                date_text = "今日"
            elif status == "past":
                date_text = f"{date[5:]} 已发布"
            else:
                date_text = f"{date[5:]} 将发布"
            fq = e.get("fiscalQuarter", "")
            time_label = e.get("timeLabel", "")
            title = f"美股财报｜{symbol} {date_text}{(' ' + fq) if fq else ''}财报"
            parts = []
            name = e.get("name", "")
            if name:
                parts.append(name)
            eps = e.get("epsForecast")
            last_eps = e.get("lastYearEPS")
            if eps or last_eps:
                parts.append(f"预计EPS {eps or '—'} vs 去年同期 {last_eps or '—'}")
            if time_label:
                parts.append(time_label)
            mc = e.get("marketCap", "")
            if mc:
                parts.append(f"市值 {mc}")
            summary = " · ".join(parts)
            # 排序用时间：当前时刻往前推 2 小时。财报是日历提醒而非突发快讯，
            # 直接用当前时刻仍会连排霸占首屏；整体下沉约 2 小时位置，
            # 与当天的市场消息自然混排，用户往下翻即可看到。
            sort_dt = datetime.now() - timedelta(hours=2)
            # 重要级收紧：今日发布 or 市值 ≥ 500 亿美元 or 知名大票（部分股票
            # Nasdaq 不返回市值，用白名单兜底）才标重要。
            mc_v = _parse_mktcap(mc)
            _mega = {"AAPL", "NVDA", "MSFT", "GOOGL", "GOOG", "AMZN", "META", "AVGO",
                     "TSLA", "BRK.B", "BRK/A", "JPM", "V", "MA", "WMT", "XOM", "UNH",
                     "LLY", "COST", "HD", "JNJ", "PG", "BABA", "NFLX", "ORCL", "AMD",
                     "TMUS", "DIS", "KO", "PEP", "MRK", "ABBV", "CVX", "PLTR", "INTU",
                     "NOW", "IBM", "GE", "CAT", "BA", "NKE", "MCD", "CSCO", "TMO"}
            is_imp = status == "today" or (mc_v is not None and mc_v >= 500e9) or symbol in _mega
            earn_news.append({
                "time": sort_dt.strftime("%Y-%m-%d %H:%M"),
                "title": title,
                "summary": summary,
                "source": "美股财报",
                "important": is_imp,
                "symbol": symbol,
            })
        # 重要优先，再按时间倒序；限量 12 条，避免财报淹没市场消息
        earn_news.sort(key=lambda x: (bool(x["important"]), _news_time_key(x["time"])), reverse=True)
        earn_news = earn_news[:12]
        out.extend(earn_news)
        out.sort(key=lambda x: _news_time_key(x["time"]), reverse=True)
    except Exception:
        pass

    return out


# ---------------------------------------------------------------- HTTP

STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8"),
    "/s2t.js": ("s2t.js", "application/javascript; charset=utf-8"),
    "/lightweight-charts.js": ("lightweight-charts.js", "application/javascript; charset=utf-8"),
    "/institutions.json": ("institutions.json", "application/json; charset=utf-8"),
    "/avatar-share.jpg": ("avatar-share.jpg", "image/jpeg"),
    "/bg-share.png": ("bg-share.png", "image/png"),
}



# ==================== X（推特）消息流（v182） ====================
# 抓 x.com 登出态个人页（SSR 内嵌 flight 流），解析 created_at_ms + full_text。
# x.com 被墙：只走本地代理 CONNECT 隧道（v2rayN 10808 / Clash 7890）。
# 结果常驻缓存 + 后台轮转刷新，/api/xnews 永远命中热缓存零等待。
# 红线：抓不到就少显示并在 err 里说明，绝不编造。

# 默认关注（内置，不可取消）。2026-09-28 逐个实测 x.com/<handle> 是否真实存在；
# 原 "WallStSilence" 已注销（404），替换为实测可用的 financialjuice。
X_DEFAULT_ACCOUNTS = [
    ("DeItaone", "Walter Bloomberg"),      # 美股快讯之王
    ("FirstSquawk", "First Squawk"),
    ("LiveSquawk", "LiveSquawk"),
    ("zerohedge", "Zero Hedge"),
    ("unusual_whales", "Unusual Whales"),  # 异动 / 期权流
    ("KobeissiLetter", "The Kobeissi Letter"),
    ("WatcherGuru", "Watcher.Guru"),
    ("StockMKTNewz", "Evan @StockMKTNewz"),
    ("charliebilello", "Charlie Bilello"), # 数据 / 情绪
    ("lisaabramowicz1", "Lisa Abramowicz"),# 信贷市场
    ("financialjuice", "FinancialJuice"),
]

# 搜索候选池：知名美股博主 / 交易员 / 机构 / 快讯 / 监管。
# 全部经实测核验（2026-09-28 复核 58 个候选，56 个真实存在，2 个 404 已剔除）。
# 仅作「搜索关键词 -> 候选」用；展示名以实时抓到的 name 为准，抓不到就少显示，绝不编造。
X_POOL = [
    ("DeItaone", "*Walter Bloomberg"),
    ("FirstSquawk", "First Squawk"),
    ("LiveSquawk", "LiveSquawk"),
    ("zerohedge", "zerohedge"),
    ("unusual_whales", "unusual_whales"),
    ("KobeissiLetter", "The Kobeissi Letter"),
    ("WatcherGuru", "Watcher.Guru"),
    ("StockMKTNewz", "Evan @StockMKTNewz"),
    ("charliebilello", "Charlie Bilello"),
    ("lisaabramowicz1", "Lisa Abramowicz"),
    ("financialjuice", "FinancialJuice"),
    ("bespokeinvest", "Bespoke"),
    ("LizAnnSonders", "Liz Ann Sonders"),
    ("RyanDetrick", "Ryan Detrick, CMT"),
    ("awealthofcs", "Ben Carlson"),
    ("NickTimiraos", "Nick Timiraos"),
    ("DianeSwonk", "Diane Swonk"),
    ("DavidInglesTV", "David Ingles"),
    ("jsblokland", "jeroen blokland"),
    ("dailychartbook", "Daily Chartbook"),
    ("MacroCharts", "Macro Charts"),
    ("Schuldensuehner", "Holger Zschaepitz"),
    ("SoberLook", "The Daily Shot"),
    ("TheStalwart", "Joe Weisenthal"),
    ("carlquintanilla", "Carl Quintanilla"),
    ("tracyalloway", "Tracy Alloway"),
    ("michaeljburry", "Michael Burry"),
    ("BillAckman", "Bill Ackman"),
    ("cathiedwood", "Cathie Wood"),
    ("ARKInvest", "ARK Invest"),
    ("Hedgeye", "Hedgeye"),
    ("jimcramer", "Jim Cramer"),
    ("spotgamma", "SpotGamma"),
    ("CheddarFlow", "Cheddar Flow"),
    ("MarketWatch", "MarketWatch"),
    ("WSJmarkets", "WSJ Markets"),
    ("CNBC", "CNBC"),
    ("FoxBusiness", "FOX Business"),
    ("YahooFinance", "Yahoo Finance"),
    ("investingcom", "Investing.com"),
    ("barronsonline", "Barron's"),
    ("SentimenTrader", "SentimenTrader"),
    ("PeterLBrandt", "The Factor Report"),
    ("markminervini", "Mark Minervini"),
    ("QCompounding", "Compounding Quality"),
    ("BrianFeroldi", "Brian Feroldi"),
    ("themotleyfool", "The Motley Fool"),
    ("Nasdaq", "Nasdaq"),
    ("NYSE", "NYSE"),
    ("SECGov", "U.S. SEC"),
    ("federalreserve", "Federal Reserve"),
    ("USTreasury", "Treasury Department"),
    ("stockmktnews", "Stock Market News"),
    ("BreakoutStocks", "Top Breakout Stocks"),
    ("TradersLogic", "Traders Logic"),
    ("OptionAlpha", "Option Alpha"),
]

X_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "x_accounts.json")

_X_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
         "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
_X_TWEET_RE = re.compile(
    r'created_at_ms:(\d{12,15})[^\n{}]{0,300}?full_text:"((?:[^"\\]|\\.)*)"')
_X_NAME_RE = re.compile(
    r'name:"((?:[^"\\]|\\.)*)",screen_name:"([A-Za-z0-9_]{1,15})"')
_X_AV_RE = re.compile(
    r'image_url:"(https://pbs\.twimg\.com/profile_images/[^"]+)"')
_X_RESTID_RE = re.compile(r'rest_id:"(\d{15,22})"')
# 推文对象里还有个 base64 主键 id:"VHdlZXQ6<base64("Tweet:<id>")>"，可作为备用来源
_X_B64ID_RE = re.compile(r'id:"VHdlZXQ6([A-Za-z0-9+/=]{10,60})"')
_X_SNOW_EPOCH = 1288834974657   # 雪花 id 时间戳基点（ms）
_X_BIO_RE = re.compile(r'description:"((?:[^"\\]|\\.){0,400})"')
_X_FOL_RE = re.compile(r'followers_count:(\d{2,12})')
_X_BLUE_RE = re.compile(r'is_blue_verified:(true|false)')

# 用 RLock：本模块内部存在「持锁时调用另一个也会拿锁的函数」的写法，
# 普通 Lock 会在缓存命中路径上自锁死（2026-09-28 踩过：第二次相同搜索把 /api/xnews 一起卡死）。
_X_LOCK = threading.RLock()
_X_CACHE = {}      # handle -> dict(t, items, name, avatar, err)
_X_BACKOFF = {}    # handle -> 退避截止时间（上游 429 时退 15 分钟）
_X_AVATARS = {}    # path -> (t, ctype, bytes)
_X_TTL = 180       # 单账号刷新间隔（秒）
_X_MAX_PER = 6     # 每账号保留的最新条数（SSR 只内嵌 ~5 条）
_X_SEARCH = {}     # normquery -> (t, result)，避免重复打上游
_X_SEARCH_TTL = 600
_X_POOLMETA = {}   # handle(lower) -> (t, prof)，候选池账号懒加载资料

# 规范化大小写：默认 + 候选池里用作者原始写法
_X_CANON = {}
for _h, _n in X_DEFAULT_ACCOUNTS:
    _X_CANON.setdefault(_h.lower(), _h)
for _h, _n in X_POOL:
    _X_CANON.setdefault(_h.lower(), _h)


def _x_norm_handle(s):
    """把用户输入（@handle / 主页链接 / 纯句柄）归一成候选句柄。"""
    s = (s or "").strip()
    if not s:
        return ""
    m = re.search(r'(?:x|twitter)\.com/([A-Za-z0-9_]{1,15})', s, re.I)
    if m:
        s = m.group(1)
    s = s.lstrip("@").strip()
    if not re.fullmatch(r"[A-Za-z0-9_]{1,15}", s):
        return ""
    return _X_CANON.get(s.lower(), s)


def _x_load_follows():
    try:
        with open(X_FILE, "r", encoding="utf-8") as f:
            obj = json.load(f)
        out, seen = [], set()
        for h in (obj.get("accounts") or []):
            h = _x_norm_handle(h) or "".join(
                c for c in str(h) if c.isalnum() or c == "_")[:15]
            if h and h.lower() not in seen:
                seen.add(h.lower())
                out.append(h)
        return out
    except Exception:
        return []


def _x_save_follows(lst):
    try:
        with open(X_FILE, "w", encoding="utf-8") as f:
            json.dump({"accounts": list(lst)}, f, ensure_ascii=False, indent=2)
        return True
    except Exception:
        return False


def _x_all_handles():
    """默认 + 自定义（去重，保持顺序）。自定义在后。"""
    out, seen = [], set()
    for h, _n in X_DEFAULT_ACCOUNTS:
        if h.lower() not in seen:
            seen.add(h.lower())
            out.append(h)
    for h in _x_load_follows():
        if h.lower() not in seen:
            seen.add(h.lower())
            out.append(h)
    return out


def _x_parse_profile(html, handle):
    """从登出态个人页 SSR 里取出该 handle 的资料（必须是本人，否则视为不存在）。

    flight 流里的用户对象形如：
      avatar:$R[19]={image_url:"https://pbs.twimg.com/profile_images/..._normal.jpg"},
      banner:$R[20]={...},business_account:$R[21]={},can_view_expanded_profile:!1,
      core:$R[22]={created_at_ms:...,name:"X",screen_name:"<handle>"},...legacy:{description:"..."}
    注意：头像在 screen_name **之前**约 300 字符，简介在后，所以两头都要看。
    """
    lh = handle.lower()
    disp = ""
    idx = -1
    for m in _X_NAME_RE.finditer(html):
        if m.group(2).lower() == lh:
            disp = _x_unescape(m.group(1))
            idx = m.end(2)
            break
    if not disp or idx < 0:
        return None
    # 头像：core 之前 800 字符内最后一个 profile_images（即本账号的 avatar）
    av = None
    for m in _X_AV_RE.finditer(html[max(0, idx - 800):idx]):
        av = m.group(1)
    if not av:
        m = _X_AV_RE.search(html[idx:idx + 8000])
        av = m.group(1) if m else ""
    seg = html[idx:idx + 12000]
    bio = _X_BIO_RE.search(seg)
    fol = _X_FOL_RE.search(seg)
    bl = _X_BLUE_RE.search(seg)
    return {
        "handle": handle,
        "name": disp,
        "bio": _x_unescape(bio.group(1)).strip()[:220] if bio else "",
        "avatar": (av.replace("_normal", "_200x200") if av else ""),
        "followers": int(fol.group(1)) if fol else 0,
        "verified": (bl.group(1) == "true") if bl else False,
    }


_X_PROXY_LIST = None


def _x_proxies():
    """本地可用代理优先（v2rayN 10808 → Clash 7890），环境变量代理只作兜底。

    踩坑：从带 HTTP_PROXY 的终端启动本服务时，env 里可能是 WorkBuddy/其它
    内部代理（如 127.0.0.1:65161），它连不到 x.com 却会一直挂到超时，
    把每次抓取拖到 30s+。所以这里固定顺序 + 去重，并把已知内部端口剔除。
    """
    global _X_PROXY_LIST
    if _X_PROXY_LIST is not None:
        return _X_PROXY_LIST
    cand = [("127.0.0.1", 10808), ("127.0.0.1", 7890)]
    skip_ports = {10808, 7890, 54534, 56494, 8765}
    for k in ("https_proxy", "HTTPS_PROXY", "http_proxy", "HTTP_PROXY"):
        v = os.environ.get(k)
        if not v:
            continue
        up = urllib.parse.urlsplit(v)
        if not up.hostname:
            continue
        port = up.port or 8080
        if port in skip_ports:
            continue
        p = (up.hostname, port)
        if p not in cand:
            cand.append(p)
    _X_PROXY_LIST = cand[:4]
    return _X_PROXY_LIST


def _x_unescape(s):
    try:
        s = json.loads('"' + s + '"')
    except Exception:
        pass
    return (s.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
             .replace("&quot;", '"').replace("&#39;", "'"))


def _x_get_html(handle, timeout=15):
    headers = {"User-Agent": _X_UA,
               "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
               "Accept-Language": "en-US,en;q=0.9"}
    last = None
    for p in _x_proxies():
        try:
            return _tunneled_get(p, "x.com", "/" + handle, headers, timeout)
        except Exception as e:
            last = e
    raise last


def _x_snow_ms(tid):
    """雪花 id → 该条推文的创建毫秒时间戳（用于校验 id 和这条推文是否对得上）"""
    try:
        return (int(tid) >> 22) + _X_SNOW_EPOCH
    except Exception:
        return 0


def _x_tweet_id(html, ms, end):
    """取这条推文自己的 status id —— 只能在 full_text **之后**找。

    ⚠️ 不能往前找：往前 500 字符里的 rest_id 是**作者本人**的 id（在 core.user_results.result
       里，比 details 更早），拿它拼 /status/<用户id> 得到的链接必然是 404（2026-09-29 用户反馈
       「点跳转显示页面不存在」的根因：65 条里 44 条为空、剩下全指向同一个 2018 年的 id）。
    推文自己的 id 在 details.full_text 之后：edit_control.edit_tweet_ids → id(base64) → rest_id。
    用雪花时间戳校验，可顺便跳过「被引用/转推的内层推文」的 id。
    """
    win = html[end:end + 2200]
    cands = [(m.start(), m.group(1)) for m in _X_RESTID_RE.finditer(win)]
    for m in _X_B64ID_RE.finditer(win):
        raw = m.group(1)
        try:
            dec = base64.b64decode(raw + "=" * (-len(raw) % 4)).decode("utf-8", "replace")
        except Exception:
            continue
        tid = dec.split(":")[-1]
        if tid.isdigit():
            cands.append((m.start(), tid))
    cands.sort()
    best, bestd = "", 1 << 62
    for _pos, cid in cands:
        d = abs(_x_snow_ms(cid) - ms)
        if d < bestd:
            best, bestd = cid, d
        if d <= 3000:          # 时间戳对得上 → 就是本条
            return cid
    return best if bestd <= 600000 else ""


def _x_parse(html, handle):
    items, seen = [], set()
    for m in _X_TWEET_RE.finditer(html):
        ms = int(m.group(1))
        text = _x_unescape(m.group(2)).strip()
        if not text:
            continue
        key = (ms, text[:80])
        if key in seen:
            continue
        seen.add(key)
        tid = _x_tweet_id(html, ms, m.end())
        items.append({
            "id": tid,
            "ms": ms,
            "text": text,
            "url": ("https://x.com/%s/status/%s" % (handle, tid)) if tid
                   else ("https://x.com/%s" % handle),
        })
    items.sort(key=lambda x: -x["ms"])
    return items[:_X_MAX_PER]


def _x_refresh_one(handle):
    try:
        html = _x_get_html(handle).decode("utf-8", "replace")
        items = _x_parse(html, handle)
        prof = _x_parse_profile(html, handle) or {}
        nm = _X_NAME_RE.search(html)
        av = _X_AV_RE.search(html)
        rec = {
            "t": time.time(),
            "items": items,
            "name": prof.get("name") or (_x_unescape(nm.group(1)) if nm else handle),
            "avatar": prof.get("avatar") or (av.group(1).replace("_normal", "_200x200") if av else ""),
            "bio": prof.get("bio") or "",
            "err": "" if items else "no items parsed",
        }
        with _X_LOCK:
            _X_CACHE[handle] = rec
            _X_BACKOFF.pop(handle, None)
        return True
    except Exception as e:
        msg = str(e)
        with _X_LOCK:
            prev = _X_CACHE.get(handle) or {}
            _X_CACHE[handle] = {"t": time.time(), "items": prev.get("items", []),
                                "name": prev.get("name", handle),
                                "avatar": prev.get("avatar", ""),
                                "bio": prev.get("bio", ""), "err": msg[:120]}
            if "429" in msg or "status 4" in msg:
                _X_BACKOFF[handle] = time.time() + 900
        return False


def _x_warm_loop():
    # 1) 首轮全量顺序拉一遍自己关注的账号
    for h in _x_all_handles():
        _x_refresh_one(h)
        time.sleep(0.6)
    # 2) 候选池资料补全（搜索用）。慢速跑一次，间隔 1.2s，避免触发上游限流。
    for h, _n in X_POOL:
        with _X_LOCK:
            have = (_X_POOLMETA.get(h.lower()) or (0, {}))[1]
        if not have:
            _x_pool_meta(h)
            time.sleep(1.2)
    # 3) 常驻轮转：每 30s 补 3 个最陈旧的关注账号（含用户新关注的）
    while True:
        time.sleep(30)
        now = time.time()
        stale = [h for h in _x_all_handles()
                 if _X_BACKOFF.get(h, 0) <= now
                 and now - (_X_CACHE.get(h) or {}).get("t", 0) >= _X_TTL]
        for h in stale[:3]:
            _x_refresh_one(h)
            time.sleep(0.6)


def get_xnews():
    out, accounts = [], []
    with _X_LOCK:
        snap = {h: dict(v) for h, v in _X_CACHE.items()}
    _defc = {}
    for _h, _n in X_DEFAULT_ACCOUNTS:
        _defc[_h.lower()] = _n
    for h in _x_all_handles():
        disp = _defc.get(h.lower(), "")
        rec = snap.get(h) or {}
        acc = {"handle": h, "name": rec.get("name") or disp or h,
               "avatar": rec.get("avatar") or "",
               "bio": rec.get("bio") or "",
               "custom": h.lower() not in _defc,
               "updated": int(rec.get("t") or 0), "err": rec.get("err") or ""}
        accounts.append(acc)
        for it in rec.get("items") or []:
            row = dict(it)
            row["handle"] = h
            row["name"] = acc["name"]
            row["avatar"] = acc["avatar"]
            out.append(row)
    out.sort(key=lambda x: -x["ms"])
    return {"ok": True, "data": out, "accounts": accounts, "now": int(time.time())}


def get_xaccounts():
    """当前关注列表（默认 + 自定义）+ 候选池，供前端渲染 chips 与搜索。"""
    handles = _x_all_handles()
    with _X_LOCK:
        snap = {h: dict(v) for h, v in _X_CACHE.items()}
        pm = {k: v[1] for k, v in _X_POOLMETA.items()}
    defc, poolmap = {}, {}
    for h, n in X_DEFAULT_ACCOUNTS:
        defc[h.lower()] = h
    for h, n in X_POOL:
        poolmap[h.lower()] = n
    rows = []
    for h in handles:
        rec = snap.get(h) or {}
        rows.append({"handle": h, "name": rec.get("name") or poolmap.get(h.lower(), "") or h,
                     "avatar": rec.get("avatar") or "",
                     "bio": rec.get("bio") or "",
                     "custom": h.lower() not in defc})
    pool_rows = []
    for h, n in X_POOL:
        rec = snap.get(h) or {}
        meta = pm.get(h.lower()) or {}
        pool_rows.append({
            "handle": h,
            "name": rec.get("name") or meta.get("name") or n,
            "bio": rec.get("bio") or meta.get("bio") or "",
            "avatar": rec.get("avatar") or meta.get("avatar") or "",
        })
    return {"ok": True, "accounts": rows, "pool": pool_rows,
            "customCount": sum(1 for r in rows if r["custom"])}


def _x_row(prof, following, score=9):
    return {
        "handle": prof.get("handle", ""),
        "name": prof.get("name", ""),
        "bio": prof.get("bio", ""),
        "avatar": prof.get("avatar", ""),
        "followers": prof.get("followers", 0),
        "verified": bool(prof.get("verified")),
        "following": bool(following),
        "_s": score,
    }


def _x_pool_meta(handle):
    """候选池账号的懒加载资料（未关注也能看到真实昵称/简介/头像）。
    成功缓存 12h；失败只缓存 60s，避免一次抖动锁死 12 小时空资料。"""
    key = handle.lower()
    now = time.time()
    with _X_LOCK:
        hit = _X_POOLMETA.get(key)
        if hit:
            prof, ttl = hit[1], (12 * 3600 if hit[1] else 60)
            if now - hit[0] < ttl:
                return prof
    try:
        html = _x_get_html(handle).decode("utf-8", "replace")
        prof = _x_parse_profile(html, handle) or {}
    except Exception:
        prof = {}
    with _X_LOCK:
        if len(_X_POOLMETA) > 300:
            _X_POOLMETA.clear()
        _X_POOLMETA[key] = (now, prof)
    return prof


def _x_enrich_results(out):
    """用内存里已缓存的真实资料补全搜索结果（0 网络）。
    资料来自：已关注账号的 _X_CACHE、候选池的 _X_POOLMETA（由后台线程慢速补齐）。
    没有缓存就保持候选池里的静态核验名，绝不编造。"""
    follows = set(h.lower() for h in _x_all_handles())
    with _X_LOCK:
        pm = {k: v[1] for k, v in _X_POOLMETA.items()}
        snap = {h: dict(v) for h, v in _X_CACHE.items()}
    for r in out.get("results", []):
        lh = str(r.get("handle", "")).lower()
        rec = snap.get(r.get("handle")) or {}
        meta = pm.get(lh) or {}
        for src in (rec, meta):
            if not src:
                continue
            if src.get("name"):
                r["name"] = src["name"]
            if src.get("bio"):
                r["bio"] = src["bio"]
            if src.get("avatar"):
                r["avatar"] = src["avatar"]
            if src.get("followers"):
                r["followers"] = src["followers"]
            if src.get("verified"):
                r["verified"] = True
        r["following"] = lh in follows
    return out


def x_search(q):
    """搜 X 上的人。

    未登录状态下 x.com/search 是登录墙（307 -> /i/jf/onboarding/web?mode=login），
    GraphQL SearchUsers 对游客关闭，因此这里只用两条真实可用的路径：
      1) 关键词 -> 在实测核验过的 X_POOL 候选池 + 我的关注里做子串匹配（纯本地，0 上游）；
      2) 明确输入 @句柄 或主页链接 -> 抓 x.com/<handle> SSR 取真实资料（能解析出本人即存在）。
    候选池账号的真实昵称/简介/头像由后台线程慢速补齐，搜索本身不等待网络；
    都无命中就如实说明，不返回任何编造账号（红线）。
    """
    raw = (q or "").strip()
    if not raw:
        return {"ok": False, "error": "empty", "results": []}
    if len(raw) > 60:
        raw = raw[:60]
    key = raw.lower()
    # 支持「复数 -> 单数」降级匹配（options -> option，stocks -> stock）
    keys = [key]
    if len(key) > 3 and key.endswith("s"):
        keys.append(key[:-1])
    stems = keys[1:]
    ck = key + "|" + str(len(_x_all_handles()))
    now = time.time()
    cached = None
    with _X_LOCK:
        hit = _X_SEARCH.get(ck)
        if hit and now - hit[0] < _X_SEARCH_TTL:
            cached = hit[1]
    # 注意：_x_enrich_results 自己会拿 _X_LOCK，必须在锁外调用，否则死锁
    if cached is not None:
        return _x_enrich_results(cached)

    follows = _x_all_handles()
    fset = set(h.lower() for h in follows)
    defs = {}
    for h, n in X_DEFAULT_ACCOUNTS:
        defs[h.lower()] = n
    poolmap = {}
    for h, n in X_POOL:
        poolmap[h.lower()] = n
    with _X_LOCK:
        snap = {h: dict(v) for h, v in _X_CACHE.items()}

    res, seen = [], set()

    def add(handle, nm, bio, av, score, followers=0, verified=False):
        lh = handle.lower()
        if lh in seen:
            return
        seen.add(lh)
        res.append(_x_row({
            "handle": handle, "name": nm or handle, "bio": bio or "",
            "avatar": av or "", "followers": followers, "verified": verified,
        }, lh in fset, score))

    # --- 路径 1：候选池 + 我的关注 子串匹配（纯本地） ---
    for h, lab in list(X_POOL) + [(x, "") for x in follows]:
        lh = h.lower()
        if lh in seen:
            continue
        rec = snap.get(h) or {}
        nm = rec.get("name") or defs.get(lh) or lab or ""
        bio = rec.get("bio") or ""
        av = rec.get("avatar") or ""
        inpool = lh in poolmap
        namehit = any(s in nm.lower() for s in keys)
        handlehit = key in lh or any(s in lh for s in stems)
        biohit = any(s in bio.lower() for s in keys)
        # 打分（越小越靠前）：
        #   0 已关注且句柄完全一致 / 1 池内句柄完全一致 / 2 句柄或昵称命中（池内或已关注）
        #   3 陌生但句柄完全一致的账号 / 4 陌生账号的句柄或昵称命中 / 5 仅简介命中（最弱）
        if lh == key:
            sc = 0 if lh in fset else (1 if inpool else 3)
        elif key in lh:
            sc = 2 if (inpool or lh in fset) else 3
        elif handlehit or namehit:
            sc = 2 if (inpool or lh in fset) else 4
        elif biohit:
            sc = 5
        else:
            continue
        add(h, nm, bio, av, sc)

    # --- 路径 2：明确 @句柄 / 主页链接，或关键词完全没命中时才去解析 ---
    explicit = raw.lstrip().startswith("@") or bool(
        re.search(r'(?:x|twitter)\.com/', raw, re.I))
    cand = _x_norm_handle(raw)
    if cand and cand.lower() not in seen and (explicit or not res):
        prof = None
        try:
            html = _x_get_html(cand, timeout=10).decode("utf-8", "replace")
            prof = _x_parse_profile(html, cand)
        except Exception:
            prof = None
        if prof:
            add(cand, prof.get("name"), prof.get("bio"), prof.get("avatar"),
                3, prof.get("followers", 0), prof.get("verified", False))

    res.sort(key=lambda r: (r["_s"], not r["following"], r["handle"].lower()))
    res = res[:20]
    for r in res:
        r.pop("_s", None)
    out = {"ok": True, "q": raw, "results": res,
           "poolSize": len(X_POOL), "following": len(follows)}
    if not res:
        out["hint"] = ("x.com 未登录状态下不支持关键词搜索：请直接输入 @句柄 或粘贴主页链接；"
                       "也可以试试候选池里的关键词，例如 bilello / whales / fed / cramer。")
    with _X_LOCK:
        if len(_X_SEARCH) > 200:
            _X_SEARCH.clear()
        _X_SEARCH[ck] = (now, out)
    return _x_enrich_results(out)


def x_follow(handle, action="add"):
    """关注 / 取消关注。关注 = 写进 x_accounts.json 并立刻抓一次该账号。"""
    h = _x_norm_handle(handle)
    if not h:
        return {"ok": False, "error": "bad handle"}
    defs = set(_h.lower() for _h, _x in X_DEFAULT_ACCOUNTS)
    lst = _x_load_follows()
    lc = set(x.lower() for x in lst)
    if action == "del":
        if h.lower() in defs:
            return {"ok": False, "error": "default", "handle": h}
        lst = [x for x in lst if x.lower() != h.lower()]
        _x_save_follows(lst)
        with _X_LOCK:
            _X_SEARCH.clear()
        return {"ok": True, "handle": h, "following": False, "custom": lst}
    if h.lower() in defs or h.lower() in lc:
        return {"ok": True, "handle": h, "following": True,
                "already": True, "custom": lst}
    lst.append(h)
    if not _x_save_follows(lst):
        return {"ok": False, "error": "save failed"}
    with _X_LOCK:
        _X_SEARCH.clear()
    threading.Thread(target=_x_refresh_one, args=(h,), daemon=True).start()
    return {"ok": True, "handle": h, "following": True, "custom": lst}


def get_x_avatar(upath):
    """代理并缓存 pbs.twimg.com 头像（浏览器直连不到 twimg）。只放行 /profile_images/。"""
    if not upath.startswith("/profile_images/") or ".." in upath:
        return None
    hit = _X_AVATARS.get(upath)
    if hit and time.time() - hit[0] < 6 * 3600:
        return hit[2], hit[1]
    ctype = ("image/webp" if ".webp" in upath
             else ("image/png" if ".png" in upath else "image/jpeg"))
    last = None
    for p in _x_proxies():
        try:
            data = _tunneled_get(p, "pbs.twimg.com", upath, {"User-Agent": _X_UA}, 12)
            if len(_X_AVATARS) > 64:
                _X_AVATARS.clear()
            _X_AVATARS[upath] = (time.time(), ctype, data)
            return data, ctype
        except Exception as e:
            last = e
    raise last

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"        # 开启 keep-alive，省掉每次轮询的握手开销
    timeout = 30                          # 空闲连接自动回收，避免线程堆积

    def _accepts_gzip(self):
        return "gzip" in (self.headers.get("Accept-Encoding") or "").lower()

    def _send(self, code, body, ctype="application/json; charset=utf-8",
              extra=None, gz=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False, separators=(",", ":"))
        if isinstance(body, str):
            body = body.encode("utf-8")

        encoded = False
        if self._accepts_gzip() and len(body) > 1024:
            if gz is None:
                gz = gzip.compress(body, 6)
            if len(gz) < len(body):
                body = gz
                encoded = True

        self.send_response(code)
        self.send_header("Content-Type", ctype)
        if encoded:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.send_header("Content-Length", str(len(body)))
        if not (extra and "Cache-Control" in extra):
            self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        try:
            if body:
                self.wfile.write(body)
        except Exception:
            pass

    def _static_entry(self, name):
        """读取静态文件并缓存其 gzip 版本与 ETag，文件改动后自动失效。"""
        path = os.path.join(BASE, name)
        try:
            st = os.stat(path)
        except Exception:
            return None
        sig = (st.st_mtime_ns, st.st_size)
        with _STATIC_LOCK:
            hit = _STATIC_CACHE.get(name)
            if hit and hit["sig"] == sig:
                return hit
        try:
            with open(path, "rb") as f:
                data = f.read()
        except Exception:
            return None
        entry = {
            "sig": sig,
            "data": data,
            "gz": gzip.compress(data, 6) if len(data) > 1024 else None,
            "etag": '"%s"' % hashlib.md5(
                ("%d-%d" % sig).encode()).hexdigest()[:16],
        }
        with _STATIC_LOCK:
            _STATIC_CACHE[name] = entry
        return entry

    def _send_file(self, name, ctype):
        entry = self._static_entry(name)
        if not entry:
            self._send(404, {"error": "not found"})
            return
        # 协商缓存：内容没变直接 304，省掉重复传输（图表库 160KB）
        if self.headers.get("If-None-Match") == entry["etag"]:
            self.send_response(304)
            self.send_header("ETag", entry["etag"])
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self._send(200, entry["data"], ctype,
                   extra={"Cache-Control": "no-cache", "ETag": entry["etag"]},
                   gz=entry["gz"])

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path in STATIC:
            name, ctype = STATIC[path]
            self._send_file(name, ctype)
        elif path == "/favicon.ico":
            self._send(204, "")
        elif path == "/api/watchlist":
            self._send(200, load_watchlist())
        elif path == "/api/picks":
            self._send(200, {"ok": True, "data": load_picks()})
        elif path == "/api/institutions":
            self._send(200, {"ok": True, "data": load_institutions()})
        elif path == "/api/calendar":
            now = time.time()
            if now - _CALENDAR_CACHE["t"] < 180 and _CALENDAR_CACHE["data"]:
                data = _CALENDAR_CACHE["data"]
            else:
                data = {
                    "report": get_report_calendar(),
                    "aShareIPO": get_ipo_calendar(),
                }
                _CALENDAR_CACHE["t"] = now
                _CALENDAR_CACHE["data"] = data
            self._send(200, {"ok": True, "data": data})
        elif path == "/api/news":
            important_only = qs.get("important", ["1"])[0] == "1"
            news = get_market_news()
            if important_only:
                news = [n for n in news if n.get("important")]
            self._send(200, {"ok": True, "data": news})
        elif path == "/api/wire24":
            force = qs.get("force", ["0"])[0] == "1"
            self._send(200, get_wire24(force=force))
        elif path == "/api/qr":
            data_str = (qs.get("data", [""])[0] or "").strip()[:512]
            png = get_qr_png(data_str)
            if png:
                self._send(200, png, ctype="image/png",
                           extra={"Cache-Control": "public, max-age=86400"})
            else:
                self._send(404, b"", ctype="image/png")
        elif path == "/api/xnews":
            self._send(200, get_xnews())
        elif path == "/api/xaccounts":
            self._send(200, get_xaccounts())
        elif path == "/api/xsearch":
            self._send(200, x_search(qs.get("q", [""])[0]))
        elif path == "/api/xavatar":
            upath = qs.get("u", [""])[0]
            try:
                res = get_x_avatar(urllib.parse.unquote(upath))
                if res is None:
                    self._send(404, "not found", "text/plain")
                else:
                    data, ctype = res
                    self._send(200, data, ctype, gz=data)  # gz=data → 不重复压缩
            except Exception:
                self._send(404, "not found", "text/plain")
        elif path == "/api/translate":
            text = qs.get("text", [""])[0].strip()
            if not text:
                self._send(200, {"ok": False, "error": "missing text"})
            else:
                self._send(200, {"ok": True, "text": translate_en_to_zh(text)})
        elif path == "/api/us_earnings":
            self._send(200, {"ok": True, "data": get_us_earnings()})
        elif path == "/api/us_earnings_reactions":
            self._send(200, {"ok": True, "data": get_us_earnings_reactions()})
        elif path == "/api/earnings_results":
            self._send(200, {"ok": True, "data": get_earnings_results()})
        elif path == "/api/earnings_results_reactions":
            self._send(200, {"ok": True, "data": get_earnings_results_reactions()})
        elif path == "/api/market_signals":
            self._send(200, get_market_signals())
        elif path == "/api/market_signals_refresh":
            self._send(200, refresh_market_signals())
        elif path == "/api/usann":
            self._send(200, get_us_announcements(qs.get("force", ["0"])[0] == "1"))
        elif path == "/api/quotes":
            codes = qs.get("codes", [""])[0]
            codes = [c.strip() for c in codes.split(",") if c.strip()]
            try:
                self._send(200, {"ok": True, "data": get_quotes(codes)})
            except Exception as e:
                self._send(200, {"ok": False, "error": str(e)})
        elif path == "/api/kline":
            code = normalize_code(qs.get("code", [""])[0])
            period = qs.get("period", ["day"])[0]
            try:
                count = int(qs.get("count", ["160"])[0])
            except Exception:
                count = 160
            key = (code, period, count)
            ttl = _kl_ttl(period)
            hit = _KL_CACHE.get(key) if ttl else None
            if hit is not None:
                age = time.time() - hit[0]
                if age < ttl:
                    # 新鲜：毫秒级直接返回（K线秒出）
                    self._send(200, hit[1])
                elif age < _KL_STALE_MAX:
                    # 陈旧但可接受：先返回旧值，后台刷新 —— 图表轮询永不等待上游
                    self._send(200, hit[1])
                    _kl_refresh_async(code, period, count, key)
                else:
                    hit = None
            if hit is None:
                # 负缓存：刚刚失败过的，直接快速返回错误，不再让前端白等 10 秒超时
                if (time.time() - _KL_FAIL_TS.get(key, 0)) < _KL_FAIL_TTL:
                    self._send(200, {"ok": False, "error": "upstream busy, retry shortly",
                                     "type": period, "data": []})
                    return
                try:
                    res = get_kline(code, period, count)
                except Exception as e:
                    res = {"ok": False, "error": str(e), "data": []}
                if ttl and res.get("ok"):
                    if len(_KL_CACHE) > 2000:
                        _KL_CACHE.clear()
                    _KL_CACHE[key] = (time.time(), res)
                    _KL_FAIL_TS.pop(key, None)
                elif not res.get("ok"):
                    _KL_FAIL_TS[key] = time.time()
                self._send(200, res)
        elif path == "/api/etfholdings":
            hcode = qs.get("code", [""])[0]
            try:
                res = get_us_etf_holdings(hcode)
            except Exception as e:
                res = {"ok": False, "error": str(e), "holdings": []}
            self._send(200, res)
        elif path == "/api/search":
            q = qs.get("q", [""])[0]
            try:
                self._send(200, {"ok": True, "data": search(q)})
            except Exception as e:
                self._send(200, {"ok": False, "error": str(e)})
        elif path == "/api/profile":
            code = normalize_code(qs.get("code", [""])[0])
            try:
                data = get_profile(code)
                if data is None:
                    self._send(200, {"ok": False, "error": "not found"})
                elif data.get("error"):
                    self._send(200, {"ok": False, "error": data["error"]})
                else:
                    self._send(200, {"ok": True, "data": data})
            except Exception as e:
                self._send(200, {"ok": False, "error": str(e)})
        elif path == "/api/resolve":
            # 批量把用户粘贴的代码解析成 规范代码+名称+分类
            raw = qs.get("codes", [""])[0]
            items = [normalize_code(x) for x in re.split(r"[,\s;，、]+", raw) if x.strip()]
            items = [x for x in items if x]
            try:
                quotes = get_quotes(items)
                data = [{"code": q["code"], "name": q["name"], "market": q["market"]}
                        for q in quotes if q.get("name")]
                self._send(200, {"ok": True, "data": data})
            except Exception as e:
                self._send(200, {"ok": False, "error": str(e), "data": []})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        if self.path == "/api/xtrans":
            # 批量翻译（前端自动翻译用）；只读语义，公网隧道不做写限制
            length = int(self.headers.get("Content-Length", 0))
            rawb = self.rfile.read(length) if length else b"{}"
            try:
                try:
                    obj = json.loads(rawb.decode("utf-8"))
                except Exception:
                    obj = json.loads(rawb.decode("gb18030", errors="replace"))
                self._send(200, translate_batch(obj.get("items") or []))
            except Exception as e:
                self._send(200, {"ok": False, "data": [], "error": str(e)})
        elif self.path == "/api/xfollow":
            # 与 watchlist 同级别安全加固：公网隧道进来的写请求一律拒绝
            _cf_ray = self.headers.get("Cf-Ray")
            _host = self.headers.get("Host", "")
            if (_cf_ray or "trycloudflare.com" in _host or "cloudflare" in _host) \
                    and not os.environ.get("ALLOW_PUBLIC_WATCHLIST_WRITE"):
                self._send(403, {"ok": False, "error": "read-only via public tunnel"})
                return
            length = int(self.headers.get("Content-Length", 0))
            rawb = self.rfile.read(length) if length else b"{}"
            try:
                try:
                    obj = json.loads(rawb.decode("utf-8"))
                except Exception:
                    obj = json.loads(rawb.decode("gb18030", errors="replace"))
                self._send(200, x_follow(obj.get("handle", ""), obj.get("action", "add")))
            except Exception as e:
                self._send(200, {"ok": False, "error": str(e)})
        elif self.path == "/api/watchlist":
            # 安全加固：经公网隧道（cloudflared）进来的写请求一律拒绝，
            # 防止他人通过分享链接改写本机 watchlist.json。
            # 本地 127.0.0.1 访问无 Cf-Ray、Host 为 127.0.0.1:8765，照常保存。
            _cf_ray = self.headers.get("Cf-Ray")
            _host = self.headers.get("Host", "")
            _is_public = bool(_cf_ray) or "trycloudflare.com" in _host or "cloudflare" in _host
            if _is_public and not os.environ.get("ALLOW_PUBLIC_WATCHLIST_WRITE"):
                self._send(403, {"ok": False, "error": "read-only via public tunnel"})
                return
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length) if length else b"{}"
            try:
                try:
                    obj = json.loads(raw.decode("utf-8"))
                except Exception:
                    obj = json.loads(raw.decode("gb18030", errors="replace"))
                stocks = []
                seen = set()
                for s in obj.get("stocks", []):
                    code = normalize_code(s.get("code", ""))
                    if not code or code in seen:
                        continue
                    seen.add(code)
                    stocks.append({
                        "code": code,
                        "name": s.get("name", ""),
                        "market": s.get("market") or classify(code, s.get("name", "")),
                    })
                with open(WATCHLIST, "w", encoding="utf-8") as f:
                    json.dump({"stocks": stocks}, f, ensure_ascii=False, indent=2)
                self._send(200, {"ok": True, "count": len(stocks)})
            except Exception as e:
                self._send(200, {"ok": False, "error": str(e)})
        else:
            self._send(404, {"error": "not found"})

    def log_message(self, *args):
        pass

    def handle_one_request(self):
        # keep-alive 连接被浏览器主动断开时会抛 ConnectionReset，属正常现象，静默处理
        try:
            super().handle_one_request()
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError,
                TimeoutError, OSError):
            self.close_connection = True


_QR_CACHE = {}


def get_qr_png(text):
    """生成真实可扫码的二维码 PNG（通过同源代理避免 Canvas 跨域污染，内存缓存）。"""
    if not text:
        return None
    hit = _QR_CACHE.get(text)
    if hit:
        return hit
    url = "https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&format=png&data=" + urllib.parse.quote(text, safe="")
    try:
        raw = _fetch_raw(url, timeout=6, pool=False)
        if raw and raw[:4] == b"\x89PNG":
            if len(_QR_CACHE) > 200:
                _QR_CACHE.clear()
            _QR_CACHE[text] = raw
            return raw
    except Exception as e:
        print("[qr] error:", e, file=sys.stderr)
    return None


_WIRE24_CACHE = {"t": 0.0, "data": None}
_WIRE24_LOCK = threading.Lock()


def _strip_html(s):
    return re.sub(r"<[^>]+>", "", str(s or "")).replace("&nbsp;", " ").replace("&amp;", "&").strip()


def get_wire24(force=False):
    """7x24 小时全球财经实时快讯接收口（华尔街见闻 7x24 + 新浪财经 7x24 双源实时聚合）。"""
    now = time.time()
    with _WIRE24_LOCK:
        if not force and _WIRE24_CACHE["data"] is not None and (now - _WIRE24_CACHE["t"]) < 15:
            return _WIRE24_CACHE["data"]

    items = []

    def _fetch_wscn():
        out = []
        url = "https://api-one-wscn.awtmt.com/apiv1/content/lives?channel=global-channel&client=pc&limit=45"
        try:
            j = fetch_json(url, timeout=7, pool=False)
            for it in ((j.get("data") or {}).get("items") or []):
                ts = int(it.get("display_time") or 0)
                text = _strip_html(it.get("content_text") or it.get("content") or "")
                title = _strip_html(it.get("title") or "")
                if not text and not title:
                    continue
                if not title:
                    m = re.match(r"^【([^】]{2,60})】(.*)$", text)
                    if m:
                        title, text = m.group(1).strip(), m.group(2).strip()
                lt = time.localtime(ts) if ts else time.localtime()
                score = int(it.get("score") or 1)
                tags = [str(c) for c in (it.get("channels") or []) if c][:3]
                out.append({
                    "id": "wscn_" + str(it.get("id") or ts),
                    "ts": ts,
                    "time": time.strftime("%H:%M:%S", lt),
                    "date": time.strftime("%Y-%m-%d", lt),
                    "title": title,
                    "content": text,
                    "source": "华尔街见闻",
                    "srcKey": "wscn",
                    "important": score >= 2,
                    "tags": tags,
                    "url": it.get("uri") or "https://wallstreetcn.com/live/global",
                })
        except Exception as e:
            print("[wire24-wscn] error:", e, file=sys.stderr)
        return out

    def _fetch_sina():
        out = []
        url = "https://zhibo.sina.com.cn/api/zhibo/feed?page=1&page_size=45&zhibo_id=152&tag_id=0&dire=f&dpc=1&type=0"
        try:
            j = fetch_json(url, timeout=7, pool=False)
            lst = (((j.get("result") or {}).get("data") or {}).get("feed") or {}).get("list") or []
            for it in lst:
                raw = _strip_html(it.get("rich_text") or "")
                if not raw:
                    continue
                title, content = "", raw
                m = re.match(r"^【([^】]{2,60})】(.*)$", raw)
                if m:
                    title, content = m.group(1).strip(), m.group(2).strip()
                ct = str(it.get("create_time") or "")
                ts = 0
                try:
                    ts = int(time.mktime(time.strptime(ct[:19], "%Y-%m-%d %H:%M:%S")))
                except Exception:
                    ts = int(time.time())
                lt = time.localtime(ts) if ts else time.localtime()
                tags = [str(t.get("name") or "") for t in (it.get("tag") or []) if isinstance(t, dict) and t.get("name")][:3]
                imp = bool(it.get("is_focus")) or ("焦点" in tags) or ("重要" in tags) or ("突发" in raw[:12])
                out.append({
                    "id": "sina_" + str(it.get("id") or ts),
                    "ts": ts,
                    "time": time.strftime("%H:%M:%S", lt),
                    "date": time.strftime("%Y-%m-%d", lt),
                    "title": title,
                    "content": content,
                    "source": "新浪7×24",
                    "srcKey": "sina",
                    "important": imp,
                    "tags": tags,
                    "url": it.get("docurl") or "https://finance.sina.com.cn/7x24/",
                })
        except Exception as e:
            print("[wire24-sina] error:", e, file=sys.stderr)
        return out

    with ThreadPoolExecutor(max_workers=2) as ex:
        f1 = ex.submit(_fetch_wscn)
        f2 = ex.submit(_fetch_sina)
        items.extend(f1.result() or [])
        items.extend(f2.result() or [])

    # 按时间倒序 + 内容前 28 字去重
    items.sort(key=lambda x: x.get("ts", 0), reverse=True)
    dedup, seen = [], set()
    for it in items:
        key = re.sub(r"\W+", "", (it.get("title") or "") + (it.get("content") or ""))[:24]
        if key and key in seen:
            continue
        if key:
            seen.add(key)
        dedup.append(it)

    res = {
        "ok": True,
        "updatedAt": time.strftime("%H:%M:%S"),
        "count": len(dedup),
        "data": dedup[:80],
    }
    with _WIRE24_LOCK:
        _WIRE24_CACHE["t"] = time.time()
        _WIRE24_CACHE["data"] = res
    return res


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        pass                              # 不打印客户端断连的堆栈


class Server6(Server):
    """IPv6 回环监听。

    浏览器访问 http://localhost 时会优先解析到 ::1，若只监听了 IPv4，
    在开了 Clash/TUN 一类全局代理的机器上，这次 IPv6 连接不会被立刻拒绝，
    而是要干等约 2 秒超时才回落到 127.0.0.1 —— 每次轮询都白白多花 2 秒。
    同时监听 ::1 可彻底消除这段延迟。
    """
    address_family = socket.AF_INET6

    def server_bind(self):
        try:
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
        except Exception:
            pass
        super().server_bind()


def main():
    os.chdir(BASE)
    servers = []

    # 绑定 0.0.0.0：监听所有网卡，既保留本机 localhost 访问，也允许手机等局域网设备访问
    httpd4 = Server(("0.0.0.0", PORT), Handler)
    servers.append(httpd4)

    # 额外监听 IPv6 回环，两个都只绑回环地址，不对外网暴露
    try:
        httpd6 = Server6(("::1", PORT), Handler)
        servers.append(httpd6)
        threading.Thread(target=httpd6.serve_forever, daemon=True).start()
    except Exception as e:
        print("IPv6 回环监听未启用（不影响使用）:", e)

    # 启动后后台预加载美股财报数据，减少首次访问等待
    try:
        _refresh_us_earnings()
        print("美股财报数据正在后台预加载…")
    except Exception as e:
        print("美股财报预加载启动失败:", e)

    # 后台预热新闻缓存：使 /api/news 永远命中热缓存，前端零阻塞
    try:
        threading.Thread(target=_news_warm_loop, daemon=True).start()
        print("新闻缓存预热线程已启动（每 30 秒后台刷新）…")
    except Exception as e:
        print("新闻预热线程启动失败:", e)

    # 后台预热财报结果缓存：/api/earnings-results 永远命中热缓存，打开即秒出
    try:
        threading.Thread(target=_earn_results_warm_loop, daemon=True).start()
        print("财报结果预热线程已启动（每 10 分钟后台刷新）…")
    except Exception as e:
        print("财报结果预热线程启动失败:", e)

    # 后台预热 K线缓存：自选股 + 常用指数各周期持续驻留内存，点击即秒出
    try:
        threading.Thread(target=_warm_kline_cache, daemon=True).start()
        print("K线缓存预热线程已启动（后台持续刷新）…")
    except Exception as e:
        print("K线预热线程启动失败:", e)

    # 后台扫描美股市场信号（日线 EMA60/99 金叉与死叉 + RSI底背离），首次启动即执行，之后每日刷新
    try:
        threading.Thread(target=_scan_market_signals, daemon=True).start()
        print("市场信号扫描线程已启动（首次扫描在后台进行）…")
    except Exception as e:
        print("市场信号扫描线程启动失败:", e)

    # 后台常驻预热行情缓存：指数条/宏观（BTC/黄金/标普）等慢源永远命中热缓存
    try:
        threading.Thread(target=_warm_quote_cache, daemon=True).start()
        print("行情缓存预热线程已启动（每 %d 秒后台刷新整包行情）…" % _WARM_QUOTE_INTERVAL)
    except Exception as e:
        print("行情预热线程启动失败:", e)

    # 后台预热 X（推特）消息缓存：/api/xnews 永远命中热缓存，打开即秒出
    try:
        threading.Thread(target=_x_warm_loop, daemon=True).start()
        print("X消息缓存预热线程已启动（后台轮转刷新 %d 个账号 + 用户自定义关注）…"
              % len(X_DEFAULT_ACCOUNTS))
    except Exception as e:
        print("X消息预热线程启动失败:", e)

    print("看盘服务已启动: http://localhost:%d" % PORT)
    # 尝试打印局域网 IP，方便手机在同一 WiFi 下访问
    try:
        import socket as _socket
        _s = _socket.socket(_socket.AF_INET, _socket.SOCK_DGRAM)
        _s.connect(("8.8.8.8", 80))
        _lan = _s.getsockname()[0]
        _s.close()
        print("手机访问（与电脑同一 WiFi）: http://%s:%d" % (_lan, PORT))
    except Exception:
        pass
    print("监听: " + " , ".join(
        "%s:%d" % (("[::1]" if s.address_family == socket.AF_INET6 else "0.0.0.0"), PORT)
        for s in servers))
    print("关闭此窗口即可停止服务。")
    try:
        httpd4.serve_forever()
    except KeyboardInterrupt:
        for s in servers:
            s.shutdown()


if __name__ == "__main__":
    main()
