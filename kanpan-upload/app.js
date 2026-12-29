/* 我的自选 · 看盘 — 前端逻辑 */
'use strict';

// 顶部指数条。 domestic=国内（含恒生），overseas=海外；kcode 为点击后实际拉取 K 线的代码
// （部分海外指数腾讯直连 K 线只有 1 行，改用对应 ETF 代理，走势基本一致）
const DOMESTIC_INDEXES = [
  { code: 'sh000001', label: '上证指数' },
  { code: 'sz399001', label: '深证成指' },
  { code: 'sz399006', label: '创业板指' },
  { code: 'sh000688', label: '科创50' },
  { code: 'hkHSI', label: '恒生指数' }
];
const OVERSEAS_INDEXES = [
  { code: 'usIXIC', label: '纳斯达克', kcode: 'usQQQ' },
  { code: 'usDJI', label: '道琼斯', kcode: 'usDIA' },
  { code: 'usINX', label: '标普500', kcode: 'usSPY' },
  { code: 'usEWT', label: '台湾指数', kcode: 'usEWT' },
  { code: 'hf_NQ', label: '纳指期货', kcode: 'usQQQ' },
  { code: 'hf_ES', label: '标普期货', kcode: 'usSPY' },
  { code: 'hf_YM', label: '道指期货', kcode: 'usDIA' }
];
// 全球各大洲重要大盘指数（investing.com 世界指数）
// kcode 为对应走势 ETF，因海外指数腾讯 K 线覆盖不全，用 ETF 代理走势
const GLOBAL_INDEXES = [
  { code: 'idx_DAX', label: '德国DAX', kcode: 'usDAX' },
  { code: 'idx_FTSE', label: '英国富时100', kcode: 'usEWU' },
  { code: 'idx_CAC', label: '法国CAC40', kcode: 'usEWQ' },
  { code: 'idx_STOXX50E', label: '欧洲斯托克50', kcode: 'usFEZ' },
  { code: 'idx_N225', label: '日经225', kcode: 'usEWJ' },
  { code: 'idx_KOSPI', label: '韩国KOSPI', kcode: 'usEWY' },
  { code: 'idx_SENSEX', label: '印度Sensex', kcode: 'usINDY' },
  { code: 'idx_ASX200', label: '澳洲ASX200', kcode: 'usEWA' },
  { code: 'idx_STI', label: '新加坡STI', kcode: 'usEWS' },
  { code: 'idx_IBOV', label: '巴西IBOV', kcode: 'usEWZ' },
  { code: 'idx_TSX', label: '加拿大TSX', kcode: 'usEWC' },
  { code: 'idx_JSE', label: '南非Top40', kcode: 'usEZA' }
];
const INDEXES = DOMESTIC_INDEXES.concat(OVERSEAS_INDEXES, GLOBAL_INDEXES);

// 「大宗商品」tab：全部商品期货品种。
// 数据源全部为国内源（新浪财经）：hf_ 前缀 = 外盘（纽约原油/黄金、CBOT 农产品、ICE 软商品等）；
// nf_ 前缀 = 国内商品期货（上期所/大商所/郑商所/广期所，元/吨等人民币计价）。
// 涨跌基准：外盘 = 昨收；国内 = 昨结算价（国内期货惯例）。代码均经实测有数据，zf_/停牌品种未收录。
const COMMODITY_GROUPS = [
  { title: '能源', items: [
    { code: 'hf_CL', name: 'WTI原油' }, { code: 'hf_OIL', name: '布伦特原油' },
    { code: 'hf_NG', name: '美国天然气' }, { code: 'hf_HO', name: '美取暖油' },
    { code: 'nf_SC0', name: '上海原油' }, { code: 'nf_FU0', name: '燃料油' },
    { code: 'nf_LU0', name: '低硫燃料油' }, { code: 'nf_BU0', name: '沥青' },
    { code: 'nf_PG0', name: '液化石油气' },
  ] },
  { title: '贵金属', items: [
    { code: 'hf_GC', name: '纽约黄金' }, { code: 'hf_XAU', name: '伦敦金' },
    { code: 'hf_SI', name: '纽约白银' }, { code: 'hf_XAG', name: '伦敦银' },
    { code: 'nf_AU0', name: '沪金' }, { code: 'nf_AG0', name: '沪银' },
  ] },
  { title: '基本金属', items: [
    { code: 'hf_HG', name: '美铜' }, { code: 'nf_CU0', name: '沪铜' },
    { code: 'nf_BC0', name: '国际铜' }, { code: 'nf_AL0', name: '沪铝' },
    { code: 'nf_AO0', name: '氧化铝' }, { code: 'nf_ZN0', name: '沪锌' },
    { code: 'nf_PB0', name: '沪铅' }, { code: 'nf_NI0', name: '沪镍' },
    { code: 'nf_SN0', name: '沪锡' }, { code: 'nf_SS0', name: '不锈钢' },
  ] },
  { title: '黑色系', items: [
    { code: 'nf_RB0', name: '螺纹钢' }, { code: 'nf_HC0', name: '热轧卷板' },
    { code: 'nf_WR0', name: '线材' }, { code: 'nf_I0', name: '铁矿石' },
    { code: 'nf_J0', name: '焦炭' }, { code: 'nf_JM0', name: '焦煤' },
    { code: 'nf_SF0', name: '硅铁' }, { code: 'nf_SM0', name: '锰硅' },
  ] },
  { title: '化工', items: [
    { code: 'nf_TA0', name: 'PTA' }, { code: 'nf_PX0', name: '对二甲苯' },
    { code: 'nf_EG0', name: '乙二醇' }, { code: 'nf_MA0', name: '甲醇' },
    { code: 'nf_PP0', name: '聚丙烯' }, { code: 'nf_L0', name: '塑料' },
    { code: 'nf_V0', name: 'PVC' }, { code: 'nf_EB0', name: '苯乙烯' },
    { code: 'nf_PF0', name: '短纤' }, { code: 'nf_PR0', name: '瓶片' },
    { code: 'nf_SH0', name: '烧碱' }, { code: 'nf_SA0', name: '纯碱' },
    { code: 'nf_FG0', name: '玻璃' }, { code: 'nf_UR0', name: '尿素' },
    { code: 'nf_SP0', name: '纸浆' },
  ] },
  { title: '橡胶 · 新能源', items: [
    { code: 'nf_RU0', name: '天然橡胶' }, { code: 'nf_NR0', name: '20号胶' },
    { code: 'nf_BR0', name: '丁二烯橡胶' }, { code: 'nf_SI0', name: '工业硅' },
    { code: 'nf_PS0', name: '多晶硅' }, { code: 'nf_LC0', name: '碳酸锂' },
  ] },
  { title: '油脂油料', items: [
    { code: 'hf_S', name: '美黄豆' }, { code: 'hf_BO', name: '美豆油' },
    { code: 'hf_SM', name: '美豆粉' }, { code: 'nf_A0', name: '豆一' },
    { code: 'nf_B0', name: '豆二' }, { code: 'nf_M0', name: '豆粕' },
    { code: 'nf_RM0', name: '菜粕' }, { code: 'nf_Y0', name: '豆油' },
    { code: 'nf_P0', name: '棕榈油' }, { code: 'nf_OI0', name: '菜籽油' },
    { code: 'nf_RS0', name: '菜籽' },
  ] },
  { title: '谷物 · 农副', items: [
    { code: 'hf_C', name: '美玉米' }, { code: 'hf_W', name: '美小麦' },
    { code: 'nf_C0', name: '玉米' }, { code: 'nf_CS0', name: '淀粉' },
    { code: 'nf_AP0', name: '苹果' }, { code: 'nf_JD0', name: '鸡蛋' },
    { code: 'nf_LH0', name: '生猪' }, { code: 'nf_PK0', name: '花生' },
  ] },
  { title: '软商品', items: [
    { code: 'hf_CT', name: '美棉花' }, { code: 'hf_RS', name: '美原糖' },
    { code: 'hf_KC', name: '美咖啡' }, { code: 'hf_CC', name: '可可' },
    { code: 'hf_OJ', name: '橙汁' }, { code: 'nf_CF0', name: '棉花' },
    { code: 'nf_CY0', name: '棉纱' }, { code: 'nf_SR0', name: '白糖' },
  ] },
  { title: '航运', items: [
    { code: 'nf_EC0', name: '集运欧线' },
  ] },
];
const COMMODITY_LIST = COMMODITY_GROUPS.flatMap(g => g.items);
const COMMODITY_CODES = COMMODITY_LIST.map(it => it.code);
// 分组标题的多语言对照（zh-CN/zh-TW 走 SL 的 tw()，en 取这里的值）
const COM_GROUP_EN = {
  '能源': 'Energy', '贵金属': 'Precious Metals', '基本金属': 'Base Metals', '黑色系': 'Ferrous Metals',
  '化工': 'Chemicals', '橡胶 · 新能源': 'Rubber & New Energy', '油脂油料': 'Oils & Meals',
  '谷物 · 农副': 'Grains & Farm Products', '软商品': 'Softs', '航运': 'Shipping',
};

// 「指数」tab 下表格展示的全球/主要市场指数（虚拟标的，不依赖用户自选）。
// 覆盖亚太、欧洲、美洲、中东/非洲等主流大盘指数；kcode 为 K 线代理 ETF，因部分海外指数腾讯 K 线覆盖不全。
const INDEX_TABLE_STOCKS = [
  // 中国 A 股 / 港股
  { code: 'sh000001', name: '上证指数', market: 'index' },
  { code: 'sh000016', name: '上证50', market: 'index' },
  { code: 'sh000300', name: '沪深300', market: 'index' },
  { code: 'sh000688', name: '科创50', market: 'index' },
  { code: 'sz399001', name: '深证成指', market: 'index' },
  { code: 'sz399005', name: '中小板指', market: 'index' },
  { code: 'sz399006', name: '创业板指', market: 'index' },
  { code: 'hkHSI', name: '恒生指数', market: 'index' },
  { code: 'hkHSCEI', name: '恒生国企指数', market: 'index' },
  // 美股核心
  { code: 'usINX', name: '标普500', market: 'index', kcode: 'usSPY' },
  { code: 'usIXIC', name: '纳斯达克', market: 'index', kcode: 'usQQQ' },
  { code: 'usDJI', name: '道琼斯', market: 'index', kcode: 'usDIA' },
  { code: 'usNDX', name: '纳斯达克100', market: 'index', kcode: 'usQQQ' },
  // 罗素2000/标普100 无国内实时点位源，用规模最大的对应 ETF 实时行情（涨跌幅与指数基本一致）
  { code: 'usIWM', name: '罗素2000(IWM)', market: 'index', kcode: 'usIWM' },
  { code: 'usOEF', name: '标普100(OEF)', market: 'index', kcode: 'usOEF' },
  // 美元指数：新浪外汇裸代码 DINIW 实时行情（fx_ 内部前缀）；K线用美元指数ETF UUP 代理
  { code: 'fx_DINIW', name: '美元指数', market: 'index', kcode: 'usUUP' },
  // 亚太
  { code: 'idx_N225', name: '日经225', market: 'index', kcode: 'usEWJ' },
  { code: 'idx_KOSPI', name: '韩国KOSPI', market: 'index', kcode: 'usEWY' },
  { code: 'idx_TWII', name: '台湾加权指数', market: 'index', kcode: 'usEWT' },
  { code: 'idx_STI', name: '新加坡STI', market: 'index', kcode: 'usEWS' },
  { code: 'idx_KLCI', name: '马来西亚KLCI', market: 'index', kcode: 'usEWM' },
  { code: 'idx_ASX200', name: '澳洲ASX200', market: 'index', kcode: 'usEWA' },
  { code: 'idx_VN30', name: '越南VN30', market: 'index', kcode: 'usVNM' },
  { code: 'idx_SENSEX', name: '印度Sensex', market: 'index', kcode: 'usINDY' },
  // 欧洲
  { code: 'idx_FTSE', name: '英国富时100', market: 'index', kcode: 'usEWU' },
  { code: 'idx_DAX', name: '德国DAX', market: 'index', kcode: 'usDAX' },
  { code: 'idx_CAC', name: '法国CAC40', market: 'index', kcode: 'usEWQ' },
  { code: 'idx_STOXX50E', name: '欧洲斯托克50', market: 'index', kcode: 'usFEZ' },
  // 美洲
  { code: 'idx_TSX', name: '加拿大TSX', market: 'index', kcode: 'usEWC' },
  { code: 'idx_IBOV', name: '巴西IBOV', market: 'index', kcode: 'usEWZ' },
  { code: 'idx_MXX', name: '墨西哥IPC', market: 'index', kcode: 'usEWW' },
  { code: 'idx_MERVAL', name: '阿根廷MERVAL', market: 'index', kcode: 'usARGT' },
  // 非洲 / 中东
  { code: 'idx_JSE', name: '南非Top40', market: 'index', kcode: 'usEZA' }
];

// 美股盘前/盘后动态热门标的（不在自选股里也 always 刷新）
const US_PREPOST_STOCKS = ['usAAPL', 'usNVDA', 'usTSLA', 'usMSFT', 'usAMZN', 'usGOOGL'];

/* 「高股息」tab 固定名单（美股高股息 ETF + 个股，非用户自选、不可删除）。
   ETF：红利 / 备兑收息工具；个股：电信、能源、REIT、BDC、必需消费等传统高分红标的。
   股息率为长期参考水平（随股价波动），行情为实时。 */
const DIV_STOCKS = [
  // 高股息 ETF（收息工具）
  { code: 'usSCHD', name: '施瓦布高股息ETF',    market: 'us' },
  { code: 'usVYM',  name: '先锋高股息ETF',      market: 'us' },
  { code: 'usHDV',  name: '安硕高股息ETF',      market: 'us' },
  { code: 'usDVY',  name: '安硕精选高股息ETF',  market: 'us' },
  { code: 'usSPHD', name: '标普低波高股息ETF',  market: 'us' },
  { code: 'usIDV',  name: '安硕国际高股息ETF',  market: 'us' },
  { code: 'usJEPI', name: '摩根标普备兑收入ETF', market: 'us' },
  { code: 'usJEPQ', name: '摩根纳指备兑收入ETF', market: 'us' },
  { code: 'usQYLD', name: '纳指100备兑ETF',     market: 'us' },
  { code: 'usXYLD', name: '标普500备兑ETF',     market: 'us' },
  { code: 'usDIVO', name: 'Goal高息备兑ETF',    market: 'us' },
  { code: 'usVNQ',  name: '先锋房地产REIT ETF', market: 'us' },
  // 高股息个股
  { code: 'usARCC', name: '阿瑞斯资本',   market: 'us' },
  { code: 'usMAIN', name: '主街资本',     market: 'us' },
  { code: 'usEPD',  name: '企业产品合伙', market: 'us' },
  { code: 'usENB',  name: '安桥',         market: 'us' },
  { code: 'usMO',   name: '奥驰亚',       market: 'us' },
  { code: 'usVZ',   name: '威瑞森通信',   market: 'us' },
  { code: 'usO',    name: '房地产收入REIT', market: 'us' },
  { code: 'usPFE',  name: '辉瑞',         market: 'us' },
  { code: 'usT',    name: 'AT&T',         market: 'us' },
  { code: 'usCVX',  name: '雪佛龙',       market: 'us' },
  { code: 'usADC',  name: '阿格里房产REIT', market: 'us' },
  { code: 'usXOM',  name: '埃克森美孚',   market: 'us' },
  { code: 'usABBV', name: '艾伯维',       market: 'us' },
  { code: 'usKMB',  name: '金佰利',       market: 'us' },
  { code: 'usPEP',  name: '百事',         market: 'us' },
  { code: 'usJNJ',  name: '强生',         market: 'us' },
  { code: 'usKO',   name: '可口可乐',     market: 'us' },
  { code: 'usIBM',  name: 'IBM',          market: 'us' },
  { code: 'usPG',   name: '宝洁',         market: 'us' },
];
const DIV_LIST = DIV_STOCKS.map(s => Object.assign({ virtual: true }, s));

/* 「美股ETF」tab 固定名单（约 240 只，按估算 AUM 倒序）。
   覆盖宽基/板块/国际/债券/商品/REIT/主题/杠杆/分红等。
   注：Cloudflare 拦住了服务端从 Finviz 抓取（curl/headless 均都失败），
   故采用业内公开的 AUM 排序整理静态清单。价格走腾讯实时 (us 前缀)；
   无数据的稀有 ETF 会自动走负缓存显示「—」，不影响其它列展示。 */
const ETF_STOCKS = [
  // ===== 宽基大盘（约 20 只，按 AUM 倒序）=====
  { code: 'usSPY',  name: 'SPDR标普500ETF',          market: 'us' },
  { code: 'usIVV',  name: 'iShares标普500ETF',       market: 'us' },
  { code: 'usVOO',  name: 'Vanguard标普500ETF',      market: 'us' },
  { code: 'usVTI',  name: 'Vanguard全市场ETF',       market: 'us' },
  { code: 'usQQQ',  name: '景顺纳指100ETF',          market: 'us' },
  { code: 'usVTV',  name: 'Vanguard价值ETF',         market: 'us' },
  { code: 'usVUG',  name: 'Vanguard成长ETF',         market: 'us' },
  { code: 'usVEA',  name: 'Vanguard欧澳远东ETF',     market: 'us' },
  { code: 'usIEFA', name: 'iShares欧澳远东ETF',      market: 'us' },
  { code: 'usIEMG', name: 'iShares新兴市场ETF',      market: 'us' },
  { code: 'usVXUS', name: 'Vanguard全球除美ETF',     market: 'us' },
  { code: 'usVWO',  name: 'Vanguard新兴市场ETF',     market: 'us' },
  { code: 'usIWB',  name: 'iShares罗素1000ETF',      market: 'us' },
  { code: 'usEFA',  name: 'iShares MSCI EAFE ETF',  market: 'us' },
  { code: 'usIJH',  name: 'iShares标普400中盘ETF',  market: 'us' },
  { code: 'usIWM',  name: 'iShares罗素2000ETF',      market: 'us' },
  { code: 'usVV',   name: 'Vanguard大盘ETF',         market: 'us' },
  { code: 'usQUAL', name: '景顺质量因子ETF',         market: 'us' },
  { code: 'usUSMV', name: 'iShares美国最小波动ETF',  market: 'us' },
  { code: 'usMTUM', name: 'iShares美国动量ETF',      market: 'us' },

  // ===== 风格/中盘/小盘（10）=====
  { code: 'usIJR',  name: 'iShares标普600小盘ETF',  market: 'us' },
  { code: 'usVB',   name: 'Vanguard小盘ETF',        market: 'us' },
  { code: 'usVO',   name: 'Vanguard中盘ETF',        market: 'us' },
  { code: 'usVBR',  name: 'Vanguard小盘价值ETF',    market: 'us' },
  { code: 'usVOT',  name: 'Vanguard中盘成长ETF',    market: 'us' },
  { code: 'usVXF',  name: 'Vanguard扩展市场ETF',    market: 'us' },
  { code: 'usIWS',  name: 'iShares罗素中盘价值ETF', market: 'us' },
  { code: 'usIWP',  name: 'iShares罗素中盘成长ETF', market: 'us' },
  { code: 'usIWR',  name: 'iShares罗素中盘ETF',     market: 'us' },
  { code: 'usPRF',  name: '景顺罗素1000 因子ETF',   market: 'us' },

  // ===== 发达国际市场（10）=====
  { code: 'usVGK',  name: 'Vanguard欧洲ETF',         market: 'us' },
  { code: 'usEWJ',  name: 'iShares MSCI 日本ETF',   market: 'us' },
  { code: 'usEWZ',  name: 'iShares MSCI 巴西ETF',   market: 'us' },
  { code: 'usEWU',  name: 'iShares MSCI 英国ETF',   market: 'us' },
  { code: 'usEWC',  name: 'iShares MSCI 加拿大ETF', market: 'us' },
  { code: 'usEWA',  name: 'iShares MSCI 澳大利亚ETF', market: 'us' },
  { code: 'usEWH',  name: 'iShares MSCI 香港ETF',   market: 'us' },
  { code: 'usEWG',  name: 'iShares MSCI 德国ETF',   market: 'us' },
  { code: 'usEWY',  name: 'iShares MSCI 韩国ETF',   market: 'us' },
  { code: 'usEWS',  name: 'iShares MSCI 新加坡ETF', market: 'us' },

  // ===== 新兴市场（10）=====
  { code: 'usEEM',  name: 'iShares MSCI 新兴市场ETF', market: 'us' },
  { code: 'usMCHI', name: 'iShares MSCI 中国ETF',     market: 'us' },
  { code: 'usINDA', name: 'iShares MSCI 印度ETF',     market: 'us' },
  { code: 'usKWEB', name: '景顺中国科技ETF',          market: 'us' },
  { code: 'usVSS',  name: 'Vanguard全球除美小盘ETF',  market: 'us' },
  { code: 'usIEMG', name: 'iShares核心MSCI新兴市场ETF', market: 'us' },
  { code: 'usFM',   name: 'iShares MSCI 边贸市场ETF', market: 'us' },
  { code: 'usEWT',  name: 'iShares MSCI 台湾ETF',     market: 'us' },
  { code: 'usEIDO', name: 'iShares MSCI 印尼ETF',     market: 'us' },
  { code: 'usEPHE', name: 'iShares MSCI 菲律宾ETF',   market: 'us' },

  // ===== 11 大行业 ETF（11）=====
  { code: 'usXLK',  name: '科技精选行业ETF',         market: 'us' },
  { code: 'usXLF',  name: '金融精选行业ETF',         market: 'us' },
  { code: 'usXLE',  name: '能源精选行业ETF',         market: 'us' },
  { code: 'usXLV',  name: '医疗保健精选行业ETF',     market: 'us' },
  { code: 'usXLY',  name: '可选消费精选行业ETF',     market: 'us' },
  { code: 'usXLP',  name: '必需消费精选行业ETF',     market: 'us' },
  { code: 'usXLI',  name: '工业精选行业ETF',         market: 'us' },
  { code: 'usXLU',  name: '公用事业精选行业ETF',     market: 'us' },
  { code: 'usXLB',  name: '材料精选行业ETF',         market: 'us' },
  { code: 'usXLRE', name: '房地产精选行业ETF',       market: 'us' },
  { code: 'usXLC',  name: '通信服务精选行业ETF',     market: 'us' },

  // ===== Vanguard + iShares 行业竞品（10）=====
  { code: 'usVGT',  name: 'Vanguard信息科技ETF',     market: 'us' },
  { code: 'usVFH',  name: 'Vanguard金融ETF',         market: 'us' },
  { code: 'usVDE',  name: 'Vanguard能源ETF',         market: 'us' },
  { code: 'usVHT',  name: 'Vanguard医疗保健ETF',     market: 'us' },
  { code: 'usVCR',  name: 'Vanguard消费品ETF',       market: 'us' },
  { code: 'usVDC',  name: 'Vanguard必需消费ETF',     market: 'us' },
  { code: 'usVIS',  name: 'Vanguard工业ETF',         market: 'us' },
  { code: 'usVPU',  name: 'Vanguard公用事业ETF',     market: 'us' },
  { code: 'usVAW',  name: 'Vanguard材料ETF',         market: 'us' },
  { code: 'usVOX',  name: 'Vanguard通信服务ETF',     market: 'us' },

  // ===== 行业子赛道（约 22）=====
  { code: 'usSMH',  name: 'VanEck半导体ETF',         market: 'us' },
  { code: 'usSOXX', name: 'iShares半导体ETF',        market: 'us' },
  { code: 'usSOXL', name: 'Direxion半导体3倍做多ETF', market: 'us' },
  { code: 'usSOXS', name: 'Direxion半导体3倍做空ETF', market: 'us' },
  { code: 'usXBI',  name: 'SPDR标普生物科技ETF',     market: 'us' },
  { code: 'usIBB',  name: 'iShares生物科技ETF',      market: 'us' },
  { code: 'usIHF',  name: 'iShares美国医疗设备ETF',  market: 'us' },
  { code: 'usFHLC', name: 'Fidelity医疗保健ETF',     market: 'us' },
  { code: 'usKBE',  name: 'SPDR标普银行ETF',         market: 'us' },
  { code: 'usKRE',  name: 'SPDR标普地区银行ETF',     market: 'us' },
  { code: 'usKBWB', name: '景顺KBW银行ETF',          market: 'us' },
  { code: 'usXOP',  name: 'SPDR标普油气勘探ETF',     market: 'us' },
  { code: 'usICLN', name: 'iShares全球清洁能源ETF',  market: 'us' },
  { code: 'usTAN',  name: 'Invesco太阳能ETF',        market: 'us' },
  { code: 'usLIT',  name: 'Global X锂电ETF',         market: 'us' },
  { code: 'usROBO', name: 'ROBO全球机器人ETF',       market: 'us' },
  { code: 'usBOTZ', name: 'Global X机器人ETF',       market: 'us' },
  { code: 'usKOMP', name: '景顺标普K-300 ETF',       market: 'us' },
  { code: 'usFINX', name: '景顺FinTech ETF',         market: 'us' },
  { code: 'usAIQ',  name: 'Global X人工智能ETF',     market: 'us' },
  { code: 'usIRBO', name: 'iShares机器人与人工智能ETF', market: 'us' },
  { code: 'usXME',  name: 'SPDR标普金属矿业ETF',     market: 'us' },

  // ===== 国债 / 利率（10）=====
  { code: 'usTLT',  name: 'iShares 20+年国债ETF',    market: 'us' },
  { code: 'usIEF',  name: 'iShares 7-10年国债ETF',   market: 'us' },
  { code: 'usSHY',  name: 'iShares 1-3年国债ETF',    market: 'us' },
  { code: 'usBIL',  name: '景顺1-3月国债ETF',        market: 'us' },
  { code: 'usGOVT', name: 'iShares美国国债ETF',      market: 'us' },
  { code: 'usSHV', name: 'iShares短期国债ETF',      market: 'us' },
  { code: 'usEDV',  name: 'Vanguard超长期国债ETF',   market: 'us' },
  { code: 'usVGIT', name: 'Vanguard中期国债ETF',     market: 'us' },
  { code: 'usVGSH', name: 'Vanguard短期国债ETF',     market: 'us' },
  { code: 'usVGLT', name: 'Vanguard长期国债ETF',     market: 'us' },

  // ===== 综合债 / 公司债 / 高收益债（12）=====
  { code: 'usBND',  name: 'Vanguard全债ETF',         market: 'us' },
  { code: 'usAGG',  name: 'iShares核心美国债ETF',    market: 'us' },
  { code: 'usBIV',  name: 'Vanguard中期债ETF',       market: 'us' },
  { code: 'usBLV',  name: 'Vanguard长期债ETF',       market: 'us' },
  { code: 'usBSV',  name: 'Vanguard短期债ETF',       market: 'us' },
  { code: 'usLQD',  name: 'iShares iBoxx投资级公司债ETF', market: 'us' },
  { code: 'usHYG',  name: 'iShares iBoxx高收益公司债ETF', market: 'us' },
  { code: 'usJNK',  name: 'SPDR彭博高收益债ETF',     market: 'us' },
  { code: 'usBOND', name: 'PIMCO主动债ETF',          market: 'us' },
  { code: 'usVCIT', name: 'Vanguard中期公司债ETF',   market: 'us' },
  { code: 'usVCSH', name: 'Vanguard短期公司债ETF',   market: 'us' },
  { code: 'usVCLT', name: 'Vanguard长期公司债ETF',   market: 'us' },

  // ===== 通胀保护 / 国际债 / 市政债（8）=====
  { code: 'usTIP',  name: 'iShares通胀保护债ETF',    market: 'us' },
  { code: 'usVTIP', name: 'Vanguard短期通胀保护债ETF', market: 'us' },
  { code: 'usSCHP', name: '施瓦布美国通胀保护债ETF', market: 'us' },
  { code: 'usEMB',  name: 'iShares JPMorgan新兴市场债ETF', market: 'us' },
  { code: 'usMUB',  name: 'iShares美国市政债ETF',    market: 'us' },
  { code: 'usTFI',  name: 'SPDR市政债ETF',           market: 'us' },
  { code: 'usBNDX', name: 'Vanguard国际债ETF',       market: 'us' },
  { code: 'usIAGG', name: 'iShares核心国际债ETF',    market: 'us' },

  // ===== 货币 / 短期国债（6）=====
  { code: 'usSGOV', name: 'iShares 0-3月国债ETF',    market: 'us' },
  { code: 'usNEAR', name: 'iShares短期债券积极ETF',  market: 'us' },
  { code: 'usUSFR', name: 'WisdomTree浮动利率ETF',   market: 'us' },
  { code: 'usTFLO', name: 'iShares国债主动ETF',      market: 'us' },
  { code: 'usGBIL', name: 'Goldman Sachs短期国债ETF', market: 'us' },
  { code: 'usTBIL', name: 'GraniteShares短期国债ETF', market: 'us' },

  // ===== 商品（10）=====
  { code: 'usGLD',  name: 'SPDR黄金ETF',             market: 'us' },
  { code: 'usIAU',  name: 'iShares黄金ETF',          market: 'us' },
  { code: 'usSLV',  name: 'iShares白银ETF',          market: 'us' },
  { code: 'usUSO',  name: '美国原油ETF',             market: 'us' },
  { code: 'usUNG',  name: '美国天然气ETF',           market: 'us' },
  { code: 'usBNO',  name: 'UnitedStates布伦特原油ETF', market: 'us' },
  { code: 'usDBA',  name: '景顺DB农业基金ETF',      market: 'us' },
  { code: 'usDBC',  name: '景顺DB商品指数ETF',       market: 'us' },
  { code: 'usPDBC', name: '景顺DB商品OptimumYield ETF', market: 'us' },
  { code: 'usGSG',  name: 'iShares S&P GSCI商品ETF', market: 'us' },

  // ===== 房地产 REIT（约 8）=====
  { code: 'usVNQ',  name: 'Vanguard房地产ETF',       market: 'us' },
  { code: 'usIYR',  name: 'iShares美国房地产ETF',    market: 'us' },
  { code: 'usSCHH', name: '施瓦布美国房地产ETF',    market: 'us' },
  { code: 'usXLRE', name: '房地产精选行业ETF',      market: 'us' },
  { code: 'usREET', name: 'iShares全球REIT ETF',     market: 'us' },
  { code: 'usICF',  name: 'iSharesCohen & Steers房地产ETF', market: 'us' },
  { code: 'usFREL', name: 'Fidelity MSCI房地产ETF', market: 'us' },
  { code: 'usUSRT', name: 'iShares美国REIT ETF',     market: 'us' },

  // ===== 红利 / 收息（约 12）=====
  { code: 'usHDV',  name: 'iShares高股息ETF',        market: 'us' },
  { code: 'usDVY',  name: 'iShares精选股息ETF',    market: 'us' },
  { code: 'usJEPI', name: '摩根标普500备兑收入ETF', market: 'us' },
  { code: 'usJEPQ', name: '摩根纳指备兑收入ETF',    market: 'us' },
  { code: 'usQYLD', name: 'Global X纳指100备兑ETF', market: 'us' },
  { code: 'usXYLD', name: 'Global X标普500备兑ETF', market: 'us' },
  { code: 'usDIVO', name: 'Goal高息备兑ETF',         market: 'us' },
  { code: 'usSPHD', name: '景顺标普500高股息低波ETF', market: 'us' },
  { code: 'usSPYD', name: 'SPDR标普500高股息ETF',   market: 'us' },
  { code: 'usDGRO', name: 'iShares股息成长ETF',      market: 'us' },
  { code: 'usNOBL', name: 'ProShares标普500贵族ETF', market: 'us' },
  { code: 'usVIG',  name: 'Vanguard股息成长ETF',     market: 'us' },

  // ===== 主题 / 创新（约 16）=====
  { code: 'usARKK', name: 'ARK创新ETF',              market: 'us' },
  { code: 'usARKW', name: 'ARK下一代互联网ETF',      market: 'us' },
  { code: 'usARKG', name: 'ARK基因组革命ETF',        market: 'us' },
  { code: 'usARKF', name: 'ARK金融科技创新ETF',      market: 'us' },
  { code: 'usARKQ', name: 'ARK自主技术与机器人ETF', market: 'us' },
  { code: 'usPRNT', name: '3D打印ETF',               market: 'us' },
  { code: 'usBLOK', name: 'Amplify区块链ETF',        market: 'us' },
  { code: 'usKARS', name: '景顺KraneShares电动车ETF', market: 'us' },
  { code: 'usDRIV', name: 'iShares自动驾驶与电动车ETF', market: 'us' },
  { code: 'usIDRV', name: 'iShares自动驾驶电动车ETF', market: 'us' },
  { code: 'usQTUM', name: '景顺Defiance量子计算ETF', market: 'us' },
  { code: 'usCLOU', name: 'Global X云计算ETF',       market: 'us' },
  { code: 'usSKYY', name: 'First Trust云计算ETF',    market: 'us' },
  { code: 'usHACK', name: 'ETFMG Prime网络安全ETF',  market: 'us' },
  { code: 'usBUG',  name: 'Global X网络安全ETF',     market: 'us' },
  { code: 'usWCLD', name: 'WisdomTree云计算ETF',     market: 'us' },

  // ===== 杠杆 / 反向（约 12）=====
  { code: 'usUPRO', name: 'ProShares 3倍标普500做多ETF', market: 'us' },
  { code: 'usSPXU', name: 'ProShares 3倍标普500做空ETF', market: 'us' },
  { code: 'usSSO',  name: 'ProShares 2倍标普500做多ETF', market: 'us' },
  { code: 'usSDS',  name: 'ProShares 2倍标普500做空ETF', market: 'us' },
  { code: 'usSH',   name: 'ProShares 1倍标普500做空ETF', market: 'us' },
  { code: 'usTQQQ', name: 'ProShares 3倍纳指100做多ETF', market: 'us' },
  { code: 'usSQQQ', name: 'ProShares 3倍纳指100做空ETF', market: 'us' },
  { code: 'usQLD',  name: 'ProShares 2倍纳指100做多ETF', market: 'us' },
  { code: 'usQID',  name: 'ProShares 2倍纳指100做空ETF', market: 'us' },
  { code: 'usPSQ',  name: 'ProShares 1倍纳指100做空ETF', market: 'us' },
  { code: 'usUVXY', name: 'ProShares 1.5倍VIX短期期货ETF', market: 'us' },
  { code: 'usSVXY', name: 'ProShares -0.5倍VIX短期期货ETF', market: 'us' },

  // ===== 波动率 / 恐慌（4）=====
  { code: 'usVXX',  name: 'iPath标普500 VIX短期期货ETN', market: 'us' },
  { code: 'usVIXY', name: 'ProShares VIX短期期货ETF',  market: 'us' },
  { code: 'usVXZ',  name: 'iPath标普500 VIX中期期货ETN', market: 'us' },
  { code: 'usVIXM', name: 'ProShares VIX中期期货ETF', market: 'us' },

  // ===== ESG（约 6）=====
  { code: 'usESGV', name: 'Vanguard ESG美国股票ETF', market: 'us' },
  { code: 'usESGU', name: 'iShares MSCI美国ESG优化ETF', market: 'us' },
  { code: 'usUSSG', name: 'Goldman Sachs美国ESG ETF', market: 'us' },
  { code: 'usSUSL', name: 'iShares MSCI美国可持续发展ETF', market: 'us' },
  { code: 'usSUSA', name: 'iShares MSCI美国ESG精选ETF', market: 'us' },
  { code: 'usDSI',  name: 'iShares MSCI KLD 400社会责任ETF', market: 'us' },

  // ===== 加密货币（约 7）=====
  { code: 'usIBIT', name: 'iShares比特币现货ETF',    market: 'us' },
  { code: 'usFBTC', name: 'Fidelity比特币现货ETF',   market: 'us' },
  { code: 'usARKB', name: 'ARK 21Shares比特币现货ETF', market: 'us' },
  { code: 'usBITO', name: 'ProShares比特币策略ETF', market: 'us' },
  { code: 'usHODL', name: 'VanEck比特币ETF',         market: 'us' },
  { code: 'usBTCO', name: '景顺Galaxy比特币ETF',     market: 'us' },
  { code: 'usEZBC', name: 'Franklin比特币现货ETF',   market: 'us' },

  // ===== 其它单行业 / 概念（约 12）=====
  { code: 'usITA',  name: 'iShares美国航空航天与国防ETF', market: 'us' },
  { code: 'usPAVE', name: 'Global X美国基建ETF',     market: 'us' },
  { code: 'usFHLC', name: 'Fidelity MSCI医疗保健ETF', market: 'us' },
  { code: 'usFDN',  name: 'First Trust道琼斯互联网ETF', market: 'us' },
  { code: 'usXNTK', name: '景顺标普北美科技行业ETF', market: 'us' },
  { code: 'usFTEC', name: 'Fidelity MSCI信息科技ETF', market: 'us' },
  { code: 'usIYF',  name: 'iShares美国金融ETF',      market: 'us' },
  { code: 'usIYJ',  name: 'iShares美国工业ETF',      market: 'us' },
  { code: 'usIYE',  name: 'iShares美国能源ETF',      market: 'us' },
  { code: 'usIYC',  name: 'iShares美国可选消费ETF', market: 'us' },
  { code: 'usIYK',  name: 'iShares美国必需消费ETF', market: 'us' },
  { code: 'usIYM',  name: 'iShares美国材料ETF',      market: 'us' }
];
const ETF_LIST = ETF_STOCKS.map(s => Object.assign({ virtual: true }, s));

// 分享链接配置：本地运行时 Twitter/X 不会把 localhost 变成可点击链接，
// 如需链接可点击，请把站点部署到公网后在这里填写真实域名（末尾不要斜杠）。
// 若已部署公网域名，可在下方填入固定域名；留空则自动使用当前浏览器访问的真实网址
const PUBLIC_SHARE_URL = '';

// ================= 国际化 i18n =================
// 维护 简体中文(zh-CN, fallback) 与 英文(en) 两份字典；
// 繁体中文(zh-TW) 由简中字典经简繁映射派生，减少维护量。
// 数据为原始内容（股票名、新闻正文、信号名等）不翻译，仅翻译界面框架文本。
const I18N = {
  'zh-CN': {
    'page.title': '看盘stocks',
    'app.name': '看盘stocks',
    'status.dot': '连接状态',
    'mkt.state': '交易时段状态',
    'search.placeholder': '搜索全市场股票 / 代码',
    'refresh.freq': '刷新频率',
    'opt.3s': '3秒刷新', 'opt.1s': '1秒刷新', 'opt.5s': '5秒刷新', 'opt.10s': '10秒刷新', 'opt.manual': '手动刷新',
    'theme.toggle': '切换深色 / 浅色',
    'btn.refresh': '刷新',
    'btn.add': '＋ 添加',
    'btn.share': '📤 分享',
    'btn.import': '导入自选股',
    'share.title': '分享页面',
    'share.title.kl': '分享 K 线',
    'share.title.news': '分享消息',
    'share.tab.text': '文字', 'share.tab.image': '图片', 'share.tab.link': '链接',
    'share.telegram': 'Telegram', 'share.twitter': 'Twitter', 'share.wechat': '微信', 'share.qq': 'QQ', 'share.miniapp': '小程序', 'share.douyin': '抖音',
    'share.tip.text': 'Telegram / Twitter / QQ 直接唤起；微信 / 小程序 / 抖音 自动复制内容，粘贴即可',
    'share.tip.image': '生成后下载或复制，再手动发到任意平台',
    'share.tip.link': '链接包含当前页面，部署到公网后可直接打开',
    'share.download': '⬇️ 下载图片', 'share.copyImg': '📋 复制图片', 'share.copyLink': '📋 复制链接',
    'share.localPreview': '本地预览地址', 'share.scanHint': '扫码或访问链接查看',
    'nav.all': '全部', 'nav.a': 'A股', 'nav.hk': '港股', 'nav.us': '美股', 'nav.index': '指数', 'nav.pick': '业绩优选', 'nav.div': '高股息', 'nav.etf': '美股ETF', 'nav.calendar': '市场日历', 'nav.news': '市场消息', 'nav.earnings': '美股财报', 'nav.signals': '市场信号', 'nav.institutions': '机构持仓', 'nav.earnres': '财报结果', 'nav.commodity': '大宗商品', 'nav.xnews': 'X消息', 'nav.usann': '个股消息', 'xnews.title': 'X（推特）美股消息', 'xnews.sub': '知名博主 · 交易员 · 快讯账号 · 可搜索关注 · 后台轮转刷新', 'xnews.all': '全部', 'xnews.empty': '暂无消息，正在抓取…', 'xnews.err': '拉取失败，稍后自动重试', 'xnews.noproxy': '抓不到 X 的数据：请确认本机代理已启动（v2rayN 等，端口 10808），然后点右上角刷新。', 'share.title.xnews': '分享X美股消息',
    'xn.ph': '@句柄 或 关键词，如 charliebilello · whales', 'xn.search': '搜索', 'xn.follow': '关注', 'xn.following': '已关注', 'xn.unfollow': '取消关注',
    'xn.searching': '搜索中…', 'xn.results': '搜索结果', 'xn.recommend': '推荐账号 · 全部实测可用', 'xn.nohit': '没有匹配到账号',
    'xn.tip': 'x.com 未登录时不支持关键词搜索：输入 @句柄 或粘贴主页链接最准；也可用上面的候选人名做匹配。',
    'xn.followed': '已关注，正在抓取其最新推文…', 'xn.unfollowed': '已取消关注', 'xn.fail': '操作失败，请重试', 'xn.auto': '自动翻译中文', 'usann.title': '美股个股消息', 'usann.sub': 'SEC 公告流 · 按个股标记代码 · 重大事件优先',
    'usann.f.major': '重要', 'usann.f.all': '全部', 'usann.f.mine': '自选', 'usann.refresh': '刷新',
    'usann.empty': '暂无个股公告', 'usann.err': '公告拉取失败，稍后自动重试', 'usann.openK': '点击打开该股K线',
    'xn.mine': '我的关注', 'xn.del': '取消关注', 'xn.custom': '自定义',
    'xn.trans': '译', 'xn.transing': '翻译中…', 'xn.transErr': '翻译失败', 'com.title': '大宗商品期货', 'com.sub': '外盘（纽约原油 / 黄金 / CBOT 农产品 / ICE 软商品）+ 国内商品期货全品种 · 实时行情', 'com.up': '上涨', 'com.down': '下跌', 'com.flat': '平盘', 'com.leader': '领涨', 'com.lagger': '领跌', 'com.oi': '持仓', 'com.vol': '成交', 'com.empty': '暂无大宗商品行情数据',
    'earnres.month': '本月财报',
    'earnres.title': '📑 美股财报结果（实时）',
    'earnres.sub': '实时收录昨天 / 今天 / 明天（北京时间）发布的美股财报：EPS 实际 / 预期 / 超预期 + 季度营收 + 发布后涨跌，新发布自动置顶（约 3~5 分钟内上屏）',
    'earnres.refresh': '🔄 刷新',
    'earnres.loading': '正在整理当天财报结果…',
    'earnres.empty': '近期暂无已发布的美股财报',
    'earnres.tab.released': '已发布',
    'earnres.tab.beat': '超预期',
    'earnres.tab.miss': '不及预期',
    'earnres.tab.all': '全部',
    'earnres.stat.total': '覆盖财报',
    'earnres.stat.released': '已发布',
    'earnres.stat.beat': '超预期',
    'earnres.stat.miss': '不及预期',
    'earnres.k.eps': 'EPS 实际 / 预期',
    'earnres.k.epsAct': 'EPS 实际',
    'earnres.k.epsEst': 'EPS 预期',
    'earnres.k.netincome': '净利润',
    'earnres.chip.lastq2': '财季',
    'earnres.k.surprise': '超预期',
    'earnres.k.revenue': '季度营收',
    'earnres.k.qoq': '营收环比',
    'earnres.k.yoy': 'EPS 同比',
    'earnres.k.react': '发布后',
    'earnres.wait': '待发布',
    'earnres.noest': '无预期',
    'earnres.tbc': '待确认',
    'earnres.chip.qoq': '环比',
    'earnres.pending': '待披露',
    'earnres.share': '📤 分享',
    'earnres.shareItem': '分享这条',
    'share.title.earnres1': '分享这家公司的财报',
    'share.title.earnres': '分享财报结果',
    'share.title.commodity': '分享大宗商品期货',
    'earnres.sortnote': '排序：市值从大到小 · 盘后 → 盘前',
    'earnres.src': '数据来源：Nasdaq 财报日历 + 东方财富 · 仅供参考，不构成投资建议',
    'earnres.more': '另有 ',
    'earnres.more2': ' 只未列出',
    'earnres.chip.after': '盘后',
    'earnres.chip.pre': '盘前',
    'earnres.chip.tbd': '时间未定',
    'earnres.chip.today': '今日',
    'earnres.chip.yday': '昨晚',
    'earnres.chip.lastq': '上季',
    'earnres.tag.good': '利多',
    'earnres.tag.bad': '利空',
    'earnres.tag.neu': '中性',
                                                    'th.idx': '#', 'th.name': '名称 / 代码', 'th.price': '最新价', 'th.change': '涨跌额', 'th.changePct': '涨跌幅', 'th.open': '今开', 'th.high': '最高', 'th.low': '最低', 'th.amplitude': '振幅', 'th.volume': '成交量', 'th.amount': '成交额', 'th.ytd': '年初至今', 'th.mktcap': '市值', 'th.op': '操作',
    'empty.list': '这个分类下还没有自选股，点右上角「＋添加」或「导入自选股」。',
    'mk.a': 'A股', 'mk.hk': '港股', 'mk.us': '美股', 'mk.index': '指数', 'mk.fut': '期货',
    'cal.report.title': '📊 财报披露日历（2026 半年报待披露）',
    'cal.report.col0': '预约披露日', 'cal.report.col1': '代码', 'cal.report.col2': '名称', 'cal.report.col3': '市场',
    'cal.report.empty': '暂无待披露财报数据',
    'cal.ipo.title': '🇨🇳 A股打新日历 · 东方财富（新股 / 可转债）',
    'cal.ipo.col0': '日期', 'cal.ipo.col1': '类型', 'cal.ipo.col2': '名称', 'cal.ipo.col3': '代码', 'cal.ipo.col4': '市场',
    'cal.ipo.empty': '暂无未来 30 天 A 股打新数据',
    'news.title': '全球金融重点',
    'news.filter.important': '重要', 'news.filter.all': '全部', 'news.refresh': '刷新',
    'news.sub': '聚焦 外汇 · 加密货币 · 美股 · A股 · 港股 · 地缘政治 等宏观要闻',
    'news.empty': '暂无市场消息',
    'news.empty.important': '暂无重要消息',
    'news.share.btn': '分享',
    'news.share.one': '分享这条消息',
    'news.translate': '翻译',
    'news.search.ph': '搜索消息：输入关键词（如 关税 / AI / Fed / 央行 / 公司名 / ticker）',
    'news.search.count': '共匹配 {n} 条 / 总 {t} 条',
    'news.search.noResult': '未找到包含「{q}」的消息，试试其他关键词',
    'news.search.clear': '清除',
    'news.hideTrans': '收起',
    'earn.title': '🇺🇸 美股财报日历',
    'earn.sub': '过去 3 天 + 未来 30 天 · 已发布 / 今日 / 待发布 · 数据来源 Nasdaq',
    'earn.loading': '正在加载美股财报日历，请稍候…',
    'earn.empty': '暂无美股财报数据',
    'sig.title': '📶 市场信号',
    'sig.sub': '美股 · 市值 ≥ 100 亿美元 · 每日扫描日线 EMA60/99 金叉与死叉 + RSI底背离',
    'sig.scan': '🔄 立即扫描',
    'sig.col.code': '代码', 'sig.col.name': '名称', 'sig.col.price': '最新价', 'sig.col.mktcap': '市值（亿美元）', 'sig.col.type': '信号类型', 'sig.col.conf': '置信度', 'sig.col.target': '关键位', 'sig.col.span': '距今', 'sig.col.date': '检测日期',
    'sig.empty': '暂无满足条件的市场信号',
    'kl.prev': '上一个 (←)', 'kl.next': '下一个 (→)', 'kl.share': '分享 K 线', 'kl.fullscreen': '全屏 / 退出', 'kl.close': '关闭',
    'kl.cursor': '十字光标（默认）', 'kl.measure': 'K线测量：点击两点测涨跌额 / 涨跌幅 / 区间', 'kl.brush': '笔刷：在K线面板任意位置自由画线标注', 'kl.trend': '趋势线 Trendline（Alt+T）：拖动或点击两点画线 · 点线选中后可拖端点 / 整体平移 · Delete 删除', 'kl.undo': '返回：撤销上一笔（笔刷 / 趋势线，Ctrl+Z）', 'kl.reset': '复位视图', 'kl.theme': '切换深色 / 浅色', 'kl.theme.sel': '界面主题：浅黄柔和 / 白 / 粉 / 蓝 / 黑', 'kl.theme.cream': '浅黄柔和', 'kl.theme.blue': '蓝色', 'kl.theme.black': '黑色', 'kl.theme.light': '白色', 'kl.theme.pink': '粉红色', 'kl.cstyle': 'K线样式：实心 / 空心（TradingView 样板）', 'kl.cstyle.solid': '实心K', 'kl.cstyle.hollow': '空心K',
    'kl.zoomhint': '滚轮缩放 · 拖价格轴 · 双击复位',
    'kl.holdings': '持仓', 'kl.hold.title': 'ETF 持仓：前 25 大成份股（点击个股看走势）',
    'kl.hold.weight': '权重', 'kl.hold.shares': '持股数', 'kl.hold.symbol': '代码', 'kl.hold.name': '名称',
    'kl.hold.count': '共 {n} 只持仓', 'kl.hold.empty': '暂无持仓数据', 'kl.hold.fail': '持仓数据获取失败',
    'kl.rtab.watch': '自选', 'kl.rtab.detail': '详情',
    'kl.watch.name': '名称', 'kl.watch.price': '最新', 'kl.watch.change': '涨跌',
    'kl.detail.title': '行情详情',
    'kl.profile.title': '企业简介',
    'kl.profile.loading': '加载中…',
    'kl.loading': '加载中…',
    'dlg.add.title': '添加自选股',
    'add.search.placeholder': '输入代码或名称：600519 / 茅台 / 00700 / AAPL',
    'dlg.imp.title': '导入自选股',
    'imp.hint': '把腾讯自选股里的股票粘进来，一行一个（也支持逗号/空格分隔）。\nA股 600519　港股 00700　美股 AAPL　也支持 贵州茅台(600519) 这种格式，系统会自动识别并归类。',
    'imp.placeholder': '600519\n00700\nAAPL',
    'imp.merge': '合并到现有自选', 'imp.replace': '清空后替换', 'imp.do': '开始导入',
    'lang.label': '语言',
    'toast.added': '已添加', 'toast.removed': '已删除', 'toast.imported': '已导入', 'toast.copied': '已复制', 'toast.saved': '已保存', 'toast.noData': '暂无数据', 'toast.fail': '操作失败', 'toast.linkCopied': '链接已复制', 'toast.imgCopied': '图片已复制', 'toast.imgSaved': '图片已保存',
    'tip.dataDisclaimer': '数据来自实时行情 · 仅供参考，不构成投资建议',
    'kl.period.day': '日K', 'kl.period.h4': '4H', 'kl.period.h6': '6H', 'kl.period.h8': '8H', 'kl.period.week': '周K', 'kl.period.month': '月K', 'kl.period.year': '年K',
    'sector.all': '全部', 'sector.tech': '科技', 'sector.ai': 'AI', 'sector.smart': '智能', 'sector.medical': '医疗', 'sector.catering': '餐饮', 'sector.travel': '旅游', 'sector.consumer': '消费', 'sector.bank': '银行', 'sector.other': '其他',
    'sig.loading': '正在扫描美股技术信号，请稍候…',
    'sig.type.golden': '金叉', 'sig.type.death': '死叉', 'sig.type.divergence': 'RSI底背离',
    'sig.pos.low': '低位', 'sig.pos.high': '高位', 'sig.level.day': '日线',
    'news.empty.important': '暂无重要市场消息',
    'kl.nodata': '暂无数据', 'kl.nodata.minute': '当前非交易时段，暂无分时数据（可切到日K查看）',
    'earn.share.empty': '美股财报日历：当前暂无数据', 'kl.profile.none': '暂无简介',
    'share.view.watch': '自选看盘', 'share.view.desc': '实时行情、美股财报日历、市场消息、市场信号，一站看全。',
    'share.gen.loading': '正在生成图片…',
    'share.kl.title': '美股 K 线',
    'share.kl.live': '实时行情',
    'share.badge.live': '实时行情',
    'share.disclaimer': '数据来自实时行情 · 仅供参考，不构成投资建议',
    'news.important': '重要', 'news.flash': '快讯',
    'cal.earnings': '财报', 'cal.ipo': '新股', 'cal.convertible': '可转债', 'cal.newShare': '打新',
    'share.site.desc.calendar': '新股 / 可转债 / 财报预约一览', 'share.site.desc.news': '全球市场 7x24 快讯', 'share.site.desc.signals': 'EMA60/99 金叉 / RSI 底背离', 'share.site.desc.earnings': '美股上市公司财报日历', 'share.site.desc.watch': '全市场实时行情自选看盘', 'share.site.desc.institutions': '美股机构 13F 持仓变化一览',
    'inst.title': '🏦 美股机构持仓 ETF', 'inst.sub': '伯克希尔 · 桥水 · 索罗斯 · 贝莱德 · 先锋 · 富达 · ARK · 潘兴广场 · 高盛 · 摩根大通等 13F 持仓变化',
    'inst.refresh': '刷新', 'inst.loading': '正在加载机构持仓数据…', 'inst.empty': '暂无机构持仓数据',
    'inst.back': '返回列表', 'inst.source': 'SEC 13F',
    'inst.holdings': '持仓数', 'inst.noTop': '暂无前十大',
    'inst.manager': '管理人', 'inst.style': '风格', 'inst.aum': 'AUM', 'inst.concentration': '前十集中度',
    'inst.top10': '前十大持仓', 'inst.changes': '本季度调仓',
    'inst.col.ticker': '标的', 'inst.col.value': '市值', 'inst.col.weight': '权重', 'inst.col.change': '季度变化', 'inst.col.activity': '操作',
    'inst.change.new': '新进', 'inst.change.add': '增持', 'inst.change.reduce': '减持', 'inst.change.exit': '清仓'
  },
  'en': {
    'page.title': '看盘stocks',
    'app.name': '看盘stocks',
    'status.dot': 'Connection status',
    'mkt.state': 'Trading session status',
    'search.placeholder': 'Search stocks / codes across markets',
    'refresh.freq': 'Refresh interval',
    'opt.3s': 'Every 3s', 'opt.1s': 'Every 1s', 'opt.5s': 'Every 5s', 'opt.10s': 'Every 10s', 'opt.manual': 'Manual',
    'theme.toggle': 'Toggle dark / light',
    'btn.refresh': 'Refresh',
    'btn.add': '＋ Add',
    'btn.share': '📤 Share',
    'btn.import': 'Import Watchlist',
    'share.title': 'Share page',
    'share.title.kl': 'Share K-line',
    'share.title.news': 'Share news',
    'share.tab.text': 'Text', 'share.tab.image': 'Image', 'share.tab.link': 'Link',
    'share.telegram': 'Telegram', 'share.twitter': 'Twitter', 'share.wechat': 'WeChat', 'share.qq': 'QQ', 'share.miniapp': 'Mini Program', 'share.douyin': 'Douyin',
    'share.tip.text': 'Telegram / Twitter / QQ open directly; WeChat / Mini Program / Douyin copy to clipboard, then paste.',
    'share.tip.image': 'Download or copy the image, then send to any platform manually.',
    'share.tip.link': 'Link includes current page; openable once deployed to a public domain.',
    'share.download': '⬇️ Download', 'share.copyImg': '📋 Copy Image', 'share.copyLink': '📋 Copy Link',
    'share.localPreview': 'Local preview', 'share.scanHint': 'Scan or visit link',
    'nav.all': 'All', 'nav.a': 'A-Shares', 'nav.hk': 'HK', 'nav.us': 'US', 'nav.index': 'Index', 'nav.pick': 'Top Picks', 'nav.div': 'High Div', 'nav.etf': 'US ETFs', 'nav.calendar': 'Calendar', 'nav.news': 'News', 'nav.earnings': 'US Earnings', 'nav.signals': 'Signals', 'nav.institutions': 'Institutions', 'nav.earnres': 'Earnings Results', 'nav.commodity': 'Commodities', 'nav.xnews': 'X Feed', 'nav.usann': 'Stock News', 'xnews.title': 'X (Twitter) US-Stock Feed', 'xnews.sub': 'Bloggers · traders · news wires · searchable · auto-refresh', 'xnews.all': 'All', 'xnews.empty': 'No posts yet — fetching…', 'xnews.err': 'Fetch failed, retrying soon', 'xnews.noproxy': 'Cannot reach X: please start your local proxy (v2rayN, port 10808), then hit Refresh.', 'share.title.xnews': 'Share X US-Stock Feed',
    'xn.ph': '@handle or keyword, e.g. charliebilello · whales', 'xn.search': 'Search', 'xn.follow': 'Follow', 'xn.following': 'Following', 'xn.unfollow': 'Unfollow',
    'xn.searching': 'Searching…', 'xn.results': 'Results', 'xn.recommend': 'Suggested · all verified live', 'xn.nohit': 'No matching account',
    'xn.tip': 'Keyword search needs an x.com login: type @handle or paste a profile URL for the best match.',
    'xn.followed': 'Followed — pulling their latest posts…', 'xn.unfollowed': 'Unfollowed', 'xn.fail': 'Action failed, try again', 'xn.auto': 'Auto-translate to Chinese', 'usann.title': 'US Stock-Specific News', 'usann.sub': 'SEC filing feed · tagged by ticker · major events first',
    'usann.f.major': 'Major', 'usann.f.all': 'All', 'usann.f.mine': 'Watchlist', 'usann.refresh': 'Refresh',
    'usann.empty': 'No filings yet', 'usann.err': 'Failed to load filings, retrying soon', 'usann.openK': 'Click to open its chart',
    'xn.mine': 'Following', 'xn.del': 'Unfollow', 'xn.custom': 'custom',
    'xn.trans': 'Translate', 'xn.transing': 'Translating…', 'xn.transErr': 'Translation failed', 'com.title': 'Commodity Futures', 'com.sub': 'Global (WTI / Gold / CBOT grains / ICE softs) + all Chinese commodity futures - live', 'com.up': 'Up', 'com.down': 'Down', 'com.flat': 'Flat', 'com.leader': 'Top gainer', 'com.lagger': 'Top loser', 'com.oi': 'Open Int', 'com.vol': 'Volume', 'com.empty': 'No commodity quotes available',
    'earnres.month': 'This Month',
    'earnres.title': '📑 US Earnings Results (Live)',
    'earnres.sub': 'Live tracker for US earnings reported yesterday / today / tomorrow (Beijing time): EPS actual / estimate / surprise + quarterly revenue + post-release move. Newly reported names float to top (~3-5 min)',
    'earnres.refresh': '🔄 Refresh',
    'earnres.loading': 'Preparing earnings results for today…',
    'earnres.empty': 'No US earnings released recently',
    'earnres.tab.released': 'Released',
    'earnres.tab.beat': 'Beat',
    'earnres.tab.miss': 'Missed',
    'earnres.tab.all': 'All',
    'earnres.stat.total': 'In window',
    'earnres.stat.released': 'Released',
    'earnres.stat.beat': 'Beat',
    'earnres.stat.miss': 'Missed',
    'earnres.k.eps': 'EPS actual / est.',
    'earnres.k.surprise': 'Surprise',
    'earnres.k.revenue': 'Quarterly revenue',
    'earnres.k.qoq': 'Rev. QoQ',
    'earnres.k.yoy': 'EPS YoY',
    'earnres.k.react': 'Post-release',
    'earnres.wait': 'Pending',
    'earnres.noest': 'No est.',
    'earnres.tbc': 'Awaiting',
    'earnres.chip.qoq': 'QoQ',
    'earnres.chip.after': 'After-Hrs',
    'earnres.chip.pre': 'Pre-Mkt',
    'earnres.chip.tbd': 'TBD',
    'earnres.chip.today': 'Today',
    'earnres.chip.yday': 'Last Night',
    'earnres.chip.lastq': 'Last Qtr',
    'earnres.chip.lastq2': 'Fiscal Qtr',
    'earnres.k.epsAct': 'EPS actual',
    'earnres.k.epsEst': 'EPS est.',
    'earnres.k.netincome': 'Net income',
    'earnres.tag.good': 'Bullish',
    'earnres.tag.bad': 'Bearish',
    'earnres.tag.neu': 'Neutral',
    'earnres.more': 'Plus ',
    'earnres.more2': ' more not shown',
    'earnres.sortnote': 'Sorted by market cap · after-hours → pre-market',
    'earnres.src': 'Source: Nasdaq earnings calendar + Eastmoney · for reference only, not investment advice',
    'earnres.pending': 'Not filed',
    'earnres.share': '📤 Share',
    'earnres.shareItem': 'Share this row',
    'share.title.earnres1': 'Share This Company',
    'share.title.earnres': 'Share Earnings Results',
    'share.title.commodity': 'Share Commodities',
    'news.search.ph': 'Search news: enter keywords (e.g. tariff / AI / Fed / central bank / company / ticker)',
    'news.search.count': '{n} matches / {t} total',
    'news.search.noResult': 'No news found containing “{q}”. Try another keyword.',
    'news.search.clear': 'Clear',
                                                    'th.idx': '#', 'th.name': 'Name / Code', 'th.price': 'Last', 'th.change': 'Chg', 'th.changePct': 'Chg%', 'th.open': 'Open', 'th.high': 'High', 'th.low': 'Low', 'th.amplitude': 'Range', 'th.volume': 'Volume', 'th.amount': 'Amount', 'th.ytd': 'YTD', 'th.mktcap': 'Mkt Cap', 'th.op': 'Action',
    'empty.list': 'No watchlist stocks in this category yet. Click “＋ Add” or “Import Watchlist” at top right.',
    'mk.a': 'A-Shares', 'mk.hk': 'HK', 'mk.us': 'US', 'mk.index': 'Index', 'mk.fut': 'Futures',
    'cal.report.title': '📊 Earnings Disclosure Calendar (2026 Interim)',
    'cal.report.col0': 'Disclosure Date', 'cal.report.col1': 'Code', 'cal.report.col2': 'Name', 'cal.report.col3': 'Market',
    'cal.report.empty': 'No pending earnings disclosure',
    'cal.ipo.title': '🇨🇳 A-Share IPO Calendar · Eastmoney (IPO / Convertible)',
    'cal.ipo.col0': 'Date', 'cal.ipo.col1': 'Type', 'cal.ipo.col2': 'Name', 'cal.ipo.col3': 'Code', 'cal.ipo.col4': 'Market',
    'cal.ipo.empty': 'No A-share IPO in the next 30 days',
    'news.title': 'Global Market Highlights',
    'news.filter.important': 'Important', 'news.filter.all': 'All', 'news.refresh': 'Refresh',
    'news.sub': 'Focus on FX · Crypto · US stocks · A-shares · HK stocks · Geopolitics',
    'news.empty': 'No market news',
    'news.empty.important': 'No important news',
    'news.share.btn': 'Share',
    'news.share.one': 'Share this news',
    'news.translate': 'Translate',
    'news.hideTrans': 'Collapse',
    'earn.title': '🇺🇸 US Earnings Calendar',
    'earn.sub': 'Past 3 days + Next 30 days · Reported / Today / Upcoming · Source: Nasdaq',
    'earn.loading': 'Loading US earnings calendar, please wait…',
    'earn.empty': 'No US earnings data',
    'sig.title': '📶 Market Signals',
    'sig.sub': 'US stocks · Mkt cap ≥ $10B · Daily EMA60/99 golden & death crosses + RSI divergence',
    'sig.scan': '🔄 Scan Now',
    'sig.col.code': 'Code', 'sig.col.name': 'Name', 'sig.col.price': 'Last', 'sig.col.mktcap': 'Mkt Cap ($B)', 'sig.col.type': 'Signal', 'sig.col.conf': 'Confidence', 'sig.col.target': 'Key level', 'sig.col.span': 'Bars ago', 'sig.col.date': 'Date',
    'sig.empty': 'No matching market signals',
    'kl.prev': 'Previous (←)', 'kl.next': 'Next (→)', 'kl.share': 'Share K-line', 'kl.fullscreen': 'Fullscreen / Exit', 'kl.close': 'Close',
    'kl.cursor': 'Crosshair (default)', 'kl.measure': 'Measure: click two points for change / % / range', 'kl.brush': 'Brush: draw freely on the chart', 'kl.trend': 'Trendline (Alt+T): drag or click two points · click a line to select & drag · Delete to remove', 'kl.undo': 'Undo last drawing (brush / trendline, Ctrl+Z)', 'kl.reset': 'Reset view', 'kl.theme': 'Toggle dark / light', 'kl.theme.sel': 'UI theme: cream / white / pink / blue / black', 'kl.theme.cream': 'Soft Cream', 'kl.theme.blue': 'Blue', 'kl.theme.black': 'Black', 'kl.theme.light': 'White', 'kl.theme.pink': 'Pink', 'kl.cstyle': 'Candle style: solid / hollow (TradingView templates)', 'kl.cstyle.solid': 'Solid', 'kl.cstyle.hollow': 'Hollow',
    'kl.zoomhint': 'Scroll to zoom · drag price axis · double-click to reset',
    'kl.holdings': 'Holdings', 'kl.hold.title': 'ETF Holdings: top 25 (click a stock for its chart)',
    'kl.hold.weight': 'Weight', 'kl.hold.shares': 'Shares', 'kl.hold.symbol': 'Symbol', 'kl.hold.name': 'Name',
    'kl.hold.count': '{n} holdings total', 'kl.hold.empty': 'No holdings data', 'kl.hold.fail': 'Failed to load holdings',
    'kl.rtab.watch': 'Watch', 'kl.rtab.detail': 'Detail',
    'kl.watch.name': 'Name', 'kl.watch.price': 'Last', 'kl.watch.change': 'Chg',
    'kl.detail.title': 'Quote Details',
    'kl.profile.title': 'Company Profile',
    'kl.profile.loading': 'Loading…',
    'kl.loading': 'Loading…',
    'dlg.add.title': 'Add to Watchlist',
    'add.search.placeholder': 'Enter code or name: 600519 / Moutai / 00700 / AAPL',
    'dlg.imp.title': 'Import Watchlist',
    'imp.hint': 'Paste your Tencent watchlist stocks, one per line (comma/space also supported).\nA-share 600519　HK 00700　US AAPL　Also supports 贵州茅台(600519) format; auto-detected.',
    'imp.placeholder': '600519\n00700\nAAPL',
    'imp.merge': 'Merge into existing', 'imp.replace': 'Replace all', 'imp.do': 'Import',
    'lang.label': 'Language',
    'toast.added': 'Added', 'toast.removed': 'Removed', 'toast.imported': 'Imported', 'toast.copied': 'Copied', 'toast.saved': 'Saved', 'toast.noData': 'No data', 'toast.fail': 'Failed', 'toast.linkCopied': 'Link copied', 'toast.imgCopied': 'Image copied', 'toast.imgSaved': 'Image saved',
    'tip.dataDisclaimer': 'Data from live quotes · for reference only, not investment advice',
    'kl.period.day': 'Day', 'kl.period.h4': '4H', 'kl.period.h6': '6H', 'kl.period.h8': '8H', 'kl.period.week': 'Week', 'kl.period.month': 'Month', 'kl.period.year': 'Year',
    'sector.all': 'All', 'sector.tech': 'Tech', 'sector.ai': 'AI', 'sector.smart': 'Smart', 'sector.medical': 'Healthcare', 'sector.catering': 'Dining', 'sector.travel': 'Travel', 'sector.consumer': 'Consumer', 'sector.bank': 'Bank', 'sector.other': 'Other',
    'sig.loading': 'Scanning US technical signals, please wait…',
    'sig.type.golden': 'Golden Cross', 'sig.type.death': 'Death Cross', 'sig.type.divergence': 'RSI Divergence',
    'sig.pos.low': 'Low', 'sig.pos.high': 'High', 'sig.level.day': 'Daily',
    'news.empty.important': 'No important market news',
    'kl.nodata': 'No data', 'kl.nodata.minute': 'Market closed now; no intraday data (switch to daily K to view)',
    'earn.share.empty': 'US Earnings Calendar: no data for now', 'kl.profile.none': 'No profile',
    'share.view.watch': 'My Watchlist', 'share.view.desc': 'Live quotes, US earnings calendar, market news & signals — all in one place.',
    'share.gen.loading': 'Generating image…',
    'share.kl.title': 'US K-Line',
    'share.kl.live': 'Live Quote',
    'share.badge.live': 'Live Quote',
    'share.disclaimer': 'Data from real-time quotes · for reference only, not investment advice',
    'news.important': 'Important', 'news.flash': 'Flash',
    'cal.earnings': 'Earnings', 'cal.ipo': 'IPO', 'cal.convertible': 'Convertible', 'cal.newShare': 'New Share',
    'share.site.desc.calendar': 'IPO / Convertible / Earnings schedule', 'share.site.desc.news': 'Global market 7x24 news', 'share.site.desc.signals': 'Head & Shoulders Bottom / Top / RSI Divergence', 'share.site.desc.earnings': 'US listed companies earnings calendar', 'share.site.desc.watch': 'Real-time quotes watchlist', 'share.site.desc.institutions': 'US institutional 13F holdings changes',
    'inst.title': '🏦 US Institutional Holdings', 'inst.sub': 'Berkshire, Bridgewater, Soros, BlackRock, Vanguard, Fidelity, ARK, Pershing Square, Goldman Sachs, JPMorgan — 13F changes',
    'inst.refresh': 'Refresh', 'inst.loading': 'Loading institutional holdings…', 'inst.empty': 'No institutional holdings data',
    'inst.back': 'Back to list', 'inst.source': 'SEC 13F',
    'inst.holdings': 'Holdings', 'inst.noTop': 'No top 10',
    'inst.manager': 'Manager', 'inst.style': 'Style', 'inst.aum': 'AUM', 'inst.concentration': 'Top 10 Concentration',
    'inst.top10': 'Top 10 Holdings', 'inst.changes': 'Quarterly Changes',
    'inst.col.ticker': 'Ticker', 'inst.col.value': 'Value', 'inst.col.weight': 'Weight', 'inst.col.change': 'Q/Q Change', 'inst.col.activity': 'Activity',
    'inst.change.new': 'New', 'inst.change.add': 'Add', 'inst.change.reduce': 'Reduce', 'inst.change.exit': 'Exit'
  }
};

// 分享图随机投资名言（中文）。选择繁体时会自动经 tw() 转换；英文界面用下面的英文版。
const SHARE_QUOTES = [
  '在别人贪婪时恐惧，在别人恐惧时贪婪。—— 沃伦·巴菲特',
  '投资的第一原则是永远不要亏钱，第二原则是永远记住第一原则。—— 沃伦·巴菲特',
  '风险来自你不知道自己在做什么。—— 沃伦·巴菲特',
  '市场短期是投票机，长期是称重机。—— 本杰明·格雷厄姆',
  '价格是你付出的，价值是你得到的。—— 沃伦·巴菲特',
  '分散投资是对无知的保护，如果你知道自己在做什么，分散就没有必要。—— 沃伦·巴菲特',
  '现金流是企业的血液。——  unknown',
  '趋势是你的朋友。—— 华尔街谚语',
  '不要把所有鸡蛋放在一个篮子里。—— 民间谚语',
  '时间是最好的朋友，也是最坏的敌人。—— 彼得·林奇',
  '耐心地等待机会，然后果断地行动。—— 乔治·索罗斯',
  '投资就像打棒球，等待那个好球。—— 沃伦·巴菲特',
  '买在无人问津处，卖在人声鼎沸时。—— 投资谚语',
  '风险与收益成正比，但好的投资者会让收益大于风险。—— 霍华德·马克斯'
];

// 对应英文版（英文界面下使用，逐条与上面一一对应，保持同样的投资哲学梗）
const SHARE_QUOTES_EN = [
  'Be fearful when others are greedy, and greedy when others are fearful. — Warren Buffett',
  'Rule No.1: never lose money. Rule No.2: never forget Rule No.1. — Warren Buffett',
  'Risk comes from not knowing what you are doing. — Warren Buffett',
  'In the short run the market is a voting machine; in the long run, a weighing machine. — Benjamin Graham',
  'Price is what you pay; value is what you get. — Warren Buffett',
  'Diversification is protection against ignorance; it makes little sense if you know what you are doing. — Warren Buffett',
  'Cash flow is the bloodstream of a business. — Unknown',
  'The trend is your friend. — Wall Street proverb',
  'Do not put all your eggs in one basket. — Proverb',
  'Time is the best friend and the worst enemy. — Peter Lynch',
  'It is not whether you are right or wrong that matters, but how much money you make when right. — George Soros',
  'Investing is like baseball: wait for the good pitch. — Warren Buffett',
  'Buy when nobody is talking about it; sell when everybody is. — Investing proverb',
  'Risk and return go hand in hand, but good investors make sure return outweighs risk. — Howard Marks'
];

function randomShareQuote() {
  const pool = ((window.__lang || 'zh-CN') === 'en') ? SHARE_QUOTES_EN : SHARE_QUOTES;
  return pool[Math.floor(Math.random() * pool.length)];
}

// 简 -> 繁 完整字级映射（由 s2t.js 中的 ZH_FANTI_CHARS 提供，OpenCC STCharacters，4012 字）。
// 选择「繁體中文」时，所有动态中文（新闻 / 股票名 / 信号 / 简介等）都会经此转换为繁体，保证不出现简体字。
function zhCN2TW(str) {
  if (!str) return str;
  const map = (typeof ZH_FANTI_CHARS !== 'undefined') ? ZH_FANTI_CHARS : {};
  let out = '';
  for (const ch of str) out += map[ch] || ch;
  return out;
}

// 动态数据文本（股票名、新闻正文等）按当前语言转换为繁体；非繁体语言原样返回。
function tw(str) {
  if (!str) return str;
  return (window.__lang === 'zh-TW') ? zhCN2TW(str) : str;
}

function t(key, fallback) {
  const lang = (window.__lang || 'zh-CN');
  if (I18N[lang] && I18N[lang][key] != null) return I18N[lang][key];
  if (lang === 'zh-TW' && I18N['zh-CN'] && I18N['zh-CN'][key] != null) return zhCN2TW(I18N['zh-CN'][key]);
  if (fallback !== undefined) return fallback;
  if (I18N['zh-CN'][key] != null) return I18N['zh-CN'][key];
  return key;
}

/* ==================== 分享文案本地化 ====================
   分享图是把文字直接画进 canvas，推文文本是整段拼好的字符串，两处原先都写死了中文，
   导致「界面切英文 ≠ 分享内容切英文」。这里给分享出口加一层统一的输出翻译：

   · 简体界面：原样返回
   · 繁体界面：把还写成简体的固定标签转繁（之前这些写死的标签在繁体下仍是简体字）
   · 英文界面：先查字典 SHARE_EN（整串精确匹配），再顺序套用 SHARE_EN_RULES（带数字/星期的组合串），
     都没命中且整串已无汉字时规范全角标点；仍含汉字的多为无法翻译的动态内容
     （中文新闻正文、自选表里的中文股名），保持原样，避免出现半中半英的乱码感。

   已经走 t() 的文案在英文下本就是英文，查表不中即原样返回，不会二次翻译。 */
const SHARE_EN = {
  // —— 品牌 / 标题 / 视图 ——
  '看盘软件': 'Market App',
  '美股财报速递': 'US Earnings Flash',
  '美股财报结果': 'US Earnings Results',
  '全球股市指数': 'Global Market Indices',
  '各大洲主要大盘指数': 'Major indices across all continents',
  '📊 全市场实时行情自选看盘': '📊 Real-time quotes & watchlist',
  '🇺🇸 美股财报日历（盘前 / 盘后）': '🇺🇸 US earnings calendar (pre / after hours)',
  '📰 全球市场 7x24 快讯': '📰 Global market 7x24 news',
  '📶 技术信号每日扫描': '📶 Daily technical signal scan',
  // —— 美股时段 / 状态 ——
  '盘前': 'Pre-Mkt', '盘中': 'Regular', '盘后': 'After-Hrs', '夜盘': 'Overnight',
  '收盘': 'Closed', '休市': 'Closed', '实时': 'Live', '时间未定': 'TBD', '待定': 'TBD',
  '今日': 'Today', '昨晚': 'Last Night', '明天': 'Tomorrow', '已发布': 'Released', '待发布': 'Upcoming',
  '上季': 'Last Qtr', '财季': 'Fiscal Qtr', '环比': 'QoQ', '昨日': 'Yesterday',
  '待披露': 'Not filed', '无预期': 'No est.',
  // —— 财报字段 ——
  '市值': 'Mkt Cap', '净利润': 'Net income', '净利': 'Net', '营收': 'Revenue',
  '预期EPS': 'EPS est.', '去年同期': 'Prior year', '市场反应': 'Market reaction',
  '利多': 'Bullish', '利空': 'Bearish', '中性': 'Neutral',
  // —— 行业标签 ——
  '科技': 'Tech', '医疗': 'Healthcare', '医疗保健': 'Healthcare', '餐饮': 'Dining', '旅游': 'Travel',
  '消费': 'Consumer', '其他': 'Other', '金融': 'Financials', '能源': 'Energy',
  '工业': 'Industrials', '通信': 'Telecom', '材料': 'Materials', '公用事业': 'Utilities',
  '零售': 'Retail', '汽车': 'Auto', '半导体': 'Semiconductors', '软件': 'Software',
  '房地产': 'Real Estate', '必需消费': 'Consumer Staples', '消费必需品': 'Consumer Staples',
  '非必需消费': 'Consumer Discretionary', '可选消费': 'Consumer Discretionary',
  '金融服务': 'Financials', '金融科技': 'Fintech', '互联网': 'Internet',
  '平台科技': 'Platform Tech', 'ETF': 'ETF', 'ETF期权': 'ETF Options',
  // —— 机构风格 ——
  '价值投资 / 长期集中': 'Value / Concentrated',
  '全球宏观 / 量化多元': 'Global Macro / Quant Multi-Strategy',
  '全球宏观 / 事件驱动': 'Global Macro / Event-Driven',
  '指数巨头 / 被动配置': 'Index Giant / Passive',
  '主动成长 / 综合资管': 'Active Growth / Multi-Asset',
  '颠覆式创新 / 成长主题': 'Disruptive Innovation / Growth',
  '高集中度 / 激进价值': 'High Conviction / Activist Value',
  '综合主动 / 全球配置': 'Active Multi-Asset / Global',
  '综合主动 / 量化': 'Active Multi-Asset / Quant',
  '指数巨头 / ETF 发行': 'Index Giant / ETF Issuer',
  '多策略对冲基金 / 量化': 'Multi-Strategy Hedge Fund / Quant',
  '多策略对冲基金 / 股票多空': 'Multi-Strategy Hedge Fund / Long-Short',
  '成长型对冲基金 / 科技互联网': 'Growth Hedge Fund / Tech & Internet',
  // —— 技术信号 ——
  'EMA金叉': 'Golden Cross', 'EMA死叉': 'Death Cross', '低位': 'Low', '高位': 'High',
  '日线': 'Daily', 'RSI底背离': 'RSI Divergence',
  // —— 机构持仓 ——
  '持有': 'Hold', '新进': 'New', '增持': 'Add', '减持': 'Reduce', '清仓': 'Exit',
  '前十大持仓': 'Top 10 Holdings',
  // —— 固定整句 ——
  '数据来自 Nasdaq · 仅供参考，不构成投资建议': 'Data from Nasdaq · for reference only, not investment advice',
  '数据来自实时行情 · 仅供参考，不构成投资建议': 'Data from live quotes · for reference only, not investment advice',
  '数据来源：Nasdaq 财报日历 + 东方财富 · 仅供参考，不构成投资建议': 'Source: Nasdaq earnings calendar + Eastmoney · for reference only, not investment advice',
  '数据来源：看盘软件 · 财报结果': 'Source: Market App · Earnings Results',
  '数据来源：看盘软件 · 美股财报日历': 'Source: Market App · US Earnings Calendar',
  '排序：市值从大到小 · 盘后 → 盘前': 'Sorted by market cap · after-hours → pre-market',
  '（当前 K 线图）': '(Chart preview)',
  '（当前为本地预览地址，微信/QQ/微博等外部应用无法打开；部署公网域名后链接可正常点击）':
    '(Local preview link — WeChat / QQ / Weibo cannot open it; it works once deployed to a public domain)',
  'By 財報小動作  ·  看盘软件': 'By 財報小動作  ·  Market App',
  'By 財報小動作 · 看盘软件': 'By 財報小動作 · Market App',
  '生成失败：': 'Generation failed: ',
  '未知错误': 'Unknown error'
};

const WEEKDAY_EN = { '周日': 'Sun', '周一': 'Mon', '周二': 'Tue', '周三': 'Wed', '周四': 'Thu', '周五': 'Fri', '周六': 'Sat' };
const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
// 本地化星期名（按当前语言），周日..周六
function weekLabel(dow) {
  const zh = WEEKDAY_CN[dow] || '';
  return (window.__lang || 'zh-CN') === 'en' ? (WEEKDAY_EN[zh] || '') : tw(zh);
}
// 「4.13% 盘后」这类时段标签：后端返回中文 phase，按当前语言输出
function phaseLabel(ph) {
  if (!ph) return '';
  return shareTr(tw(ph));
}
// 其它动态标签（行业 / 利多利空 / 机构操作 / 信号类型）：同样按当前语言输出
function optLabel(s) {
  if (!s) return '';
  return shareTr(tw(s));
}
// 财季标签：后端给的是中文写法（2026年8月），英文界面换成 Aug 2026
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fqLabel(s) {
  if (!s) return '';
  const m = String(s).match(/^(\d{4})\s*年\s*(\d{1,2})\s*月$/);
  if (m && (window.__lang || 'zh-CN') === 'en') return `${MONTH_EN[Number(m[2]) - 1] || m[2]} ${m[1]}`;
  return tw(s);
}
// 名称显示：英文界面优先英文名（Oracle），中文界面优先中文名（甲骨文，繁体自动转换）
function dispName(o) {
  if (!o) return '';
  const en = o.enName || o.name || '';
  const cn = o.cnName || '';
  if ((window.__lang || 'zh-CN') === 'en') return en || cn;
  return tw(cn || en);
}
// 分享文案「中英成对」写法：英文界面取 en，其余界面取中文（繁体交给 tw()）。
// 注意 en 允许是空串（英文里不需要的「只」这类量词），所以只判 null/undefined，不判空串。
function SL(zh, en) {
  if ((window.__lang || 'zh-CN') === 'en') return (en != null) ? en : zh;
  return tw(zh);
}

const SHARE_EN_RULES = [
  // —— 先处理整串标题（更具体，必须排在通用规则前面）——
  // 日期两种写法都要认：美股财报速递用 2026-09-11，财报结果用 2026.09.11
  [/^📊 美股财报速递 · ([\d.\-]+)(?:（(周[一二三四五六日])）)?$/, (m, d, w) => `📊 US Earnings Flash · ${d}${w ? ' (' + (WEEKDAY_EN[w] || w) + ')' : ''}`],
  [/^📑 美股财报结果 · ([\d.\-]+)$/, '📑 US Earnings Results · $1'],
  [/^📑 美股财报结果 ([\d.\-]+)$/, '📑 US Earnings Results $1'],
  [/^📊 (.+) · 财报结果$/, '📊 $1 · Earnings Results'],
  [/^📊 (.+) 财报 EPS (.+)$/, '📊 $1 earnings EPS $2'],
  [/^(.+) · 财报结果$/, '$1 · Earnings Results'],
  [/^(.+) · 财报$/, '$1 · Earnings'],
  [/^(.+)\s+财报$/, '$1 earnings'],
  // —— 组合句 ——
  [/·\s*(周[一二三四五六日])\s*·\s*共\s*(\d+)\s*只美股财报/, (m, w, n) => `· ${WEEKDAY_EN[w] || w} · ${n} US companies`],
  [/（(周[一二三四五六日])）/, (m, w) => ` (${WEEKDAY_EN[w] || w})`],
  [/^周[一二三四五六日]$/, m => WEEKDAY_EN[m] || m],
  [/^盘后\s+(\d+)$/, 'After-Hrs $1'],
  [/^盘前\s+(\d+)$/, 'Pre-Mkt $1'],
  [/^待定\s+(\d+)$/, 'TBD $1'],
  [/^共\s+(\d+)\s+只$/, '$1 companies'],
  [/^已发布\s+(\d+)\s+只\s*·\s*超预期\s+(\d+)$/, 'Released $1 · Beat $2'],
  [/·\s*已发布\s+(\d+)\s+只$/, '· Released $1'],
  [/^…?另有\s+(\d+)\s+只$/, '$1 more'],
  [/^另有\s+(\d+)\s+只未列出$/, 'Plus $1 more not shown'],
  [/^发布后 (.*)$/, 'Post-release $1'],
  [/^现价 (.*)$/, 'Last $1'],
  [/·\s*预期EPS\s+(.*)$/, '· EPS est. $1'],
  [/^预期EPS (.*)$/, 'EPS est. $1'],
  [/·\s*市值\s+(.*)$/, '· Mkt cap $1']
];

function shareTr(s) {
  if (s == null || s === '') return s;
  const lang = (window.__lang || 'zh-CN');
  const src = String(s);
  // 繁体：把还写成简体的固定标签转繁（动态中文调用处已 tw() 过，重复转换幂等，实测 4012 字映射仅 1 个生僻字例外）
  if (lang === 'zh-TW') return zhCN2TW(src);
  if (lang !== 'en') return src;
  if (SHARE_EN[src] != null) return SHARE_EN[src];
  let out = src;
  // 规则顺序套用（不提前 return）：英文输出不会再被后续中文锚点的规则命中
  for (let i = 0; i < SHARE_EN_RULES.length; i++) {
    const rule = SHARE_EN_RULES[i];
    if (rule[0].test(out)) out = out.replace(rule[0], rule[1]);
  }
  // 已无汉字时规范全角标点，读起来更像英文排版
  if (!/[\u3400-\u4dbf\u4e00-\u9fff]/.test(out)) {
    out = out.replace(/（/g, ' (').replace(/）/g, ')').replace(/：/g, ': ').replace(/，/g, ', ');
  }
  return out;
}

/* canvas 文本本地化：把 fillText / strokeText / measureText 包一层，绘制前把文案译成当前语言。
   measureText 同步翻译，保证换行、截断、居中计算的宽度用的都是译后文本，布局不会错位。
   这样 7 个分享图绘制函数不必逐行改写，也不会与已有的 t() 冲突（t() 结果已是目标语言，查表不中即原样）。 */
function l10nCtx(ctx) {
  if (!ctx) return ctx;
  const _fill = ctx.fillText.bind(ctx);
  const _stroke = ctx.strokeText.bind(ctx);
  const _measure = ctx.measureText.bind(ctx);
  ctx.fillText = (txt, x, y, mw) => _fill(shareTr(txt), x, y, mw);
  ctx.strokeText = (txt, x, y, mw) => _stroke(shareTr(txt), x, y, mw);
  ctx.measureText = txt => _measure(shareTr(txt));
  return ctx;
}

function getLang() {
  let lang = localStorage.getItem('kanpan_lang');
  if (!lang) {
    const nav = (navigator.language || 'zh-CN').toLowerCase();
    lang = nav.indexOf('zh') === 0 ? (nav.indexOf('tw') >= 0 || nav.indexOf('hk') >= 0 ? 'zh-TW' : 'zh-CN') : (nav.indexOf('en') === 0 ? 'en' : 'zh-CN');
  }
  if (lang !== 'zh-TW' && !I18N[lang]) lang = 'zh-CN';
  return lang;
}

function refreshMkLabels() {
  MK_LABEL = {
    a: t('mk.a'), hk: t('mk.hk'), us: t('mk.us'), index: t('mk.index'), fut: t('mk.fut')
  };
}

function applyI18n() {
  const lang = getLang();
  window.__lang = lang;
  document.documentElement.lang = (lang === 'zh-TW') ? 'zh-Hant' : (lang === 'en' ? 'en' : 'zh-Hans');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (val != null) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.placeholder = val;
      else el.textContent = val;
    }
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    el.placeholder = t(el.getAttribute('data-i18n-ph'));
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
  });
  refreshMkLabels();
}

function setLang(lang) {
  localStorage.setItem('kanpan_lang', lang);
  window.__lang = lang;
  applyI18n();
  try { refreshCurrentView(); } catch (e) {}
  applyI18n();
}

/* 信号标签：类型( 金叉/死叉/RSI底背离 ) + 高低位 + 级别（日线） */
function sigTypeLabel(type, pos, level) {
  const m = { 'EMA金叉': 'sig.type.golden', 'EMA死叉': 'sig.type.death', 'RSI底背离': 'sig.type.divergence' };
  const key = m[type];
  const base = key ? t(key, type) : (type || '');
  let out = base;
  if (type === 'EMA金叉' && pos) {
    // 中文「低位金叉」直接拼接；英文 Low + Golden Cross 之间要补空格
    const pre = pos === '低位' ? t('sig.pos.low') : t('sig.pos.high');
    out = (/^[A-Za-z]/.test(pre) ? pre + ' ' : pre) + base;
  }
  if (level) out += '·' + (level === '日线' ? t('sig.level.day') : level);
  return out;
}
/* badge 配色 class：金叉=金，死叉=红，RSI=蓝 */
function sigTypeClass(x) {
  if (x.type === 'EMA金叉') return 'sig-ema';
  if (x.type === 'EMA死叉') return 'sig-death';
  return 'sig-divergence';
}

// 切换语言后重渲染当前视图的动态内容（行情表 / 各面板），保留已加载数据
function refreshCurrentView() {
  try { renderTabs(); } catch (e) {}
  try { renderIndexes(); } catch (e) {}
  try { renderTable(); } catch (e) {}
  try { renderSectorBar(); } catch (e) {}
  try { renderPickBanner(); } catch (e) {}
  const v = S.view;
  if (v === 'news') { try { renderNews(); } catch (e) {} }
  else if (v === 'signals') { try { renderSignals(); } catch (e) {} }
  else if (v === 'earnings') { try { renderEarnings(); } catch (e) {} }
  else if (v === 'calendar') { try { renderCalendar(); } catch (e) {} }
  else if (v === 'commodity') { try { renderCommodity(); } catch (e) {} }
  else if (v === 'xnews') { try { renderXnews(); } catch (e) {} }
}

function classifyJS(code) {
  const c = (code || '').toLowerCase();
  // 商品期货：hf_ = 外盘、nf_ = 国内（都是期货品种，标签统一「期货」，不要被当成美股）
  if (c.startsWith('hf_') || c.startsWith('nf_')) return 'fut';
  if (c.startsWith('us')) return 'us';
  if (c.startsWith('hk')) return 'hk';
  if (c.startsWith('idx_')) return 'index';
  if (c.startsWith('fx_')) return 'index';   // 外汇/美元指数（如 fx_DINIW），归「指数」标签
  if (c.startsWith('sh') || c.startsWith('sz') || c.startsWith('bj')) return 'index';
  return 'a';
}

let MK_LABEL = { a: 'A股', hk: '港股', us: '美股', index: '指数', fut: '期货' };

const S = {
  stocks: [],            // [{code,name,market}]
  quotes: {},            // code -> quote
  virtual: {},           // 指数条虚拟标的：code -> {code,name,market,kcode}
  curK: null,            // 当前 K 线实际拉取代码（可能被 kcode 替换）
  market: 'all',
  filter: '',            // 列表本地过滤关键词
  sortKey: null,
  sortAsc: false,
  timer: null,
  timerInterval: 0,
  interval: 3000,
  paused: false,         // 页面切到后台时暂停轮询
  busy: false,           // 防止上一次刷新未回来又发起新请求
  cur: null,             // 当前K线标的
  period: 'day',
  kdata: null,
  hover: -1,
  _klCache: {},          // K线本地缓存
  picks: {},             // code -> 优选基本面明细
  klZoom: 1,             // K线缩放：1=默认，>1放大，<1缩小
  klFullscreen: true,    // 点击股票默认全屏显示K线
  maPeriods: [5, 10, 20, 60],  // MA 四条线周期（可自定义，右键 MA 按钮设置）
  rsiPeriod: 10,               // RSI 周期（可自定义，右键 RSI 按钮设置）
  maColors: [null, null, null, null],  // MA 四条线自定义颜色（null=主题默认）
  rsiColor: null,                      // RSI 自定义颜色（null=主题默认）
  seq: [],               // 当前分类下的股票序列（用于上下切换）
  seqIdx: -1,            // 当前标的在 seq 中的位置
  view: null,            // 当前视图：null=股票列表, 'calendar', 'news', 'earnings'
  calendar: null,        // 日历数据
  news: null,            // 消息数据（原始全部）
  newsFilter: 'important', // 'important' | 'all'
  newsSearch: '',         // 市场消息搜索关键词
  newsTimer: null,       // 消息自动刷新定时器
  earnings: null,        // 美股财报数据
  earningsDate: null,     // 当前选中的财报日期
  earningsReactions: null, // 已发布财报的多空标签（利多/利空/中性）
  signals: null,          // 市场信号数据
  signalsTimer: null,     // 市场信号自动刷新定时器
  profiles: {},          // 公司简介缓存 code -> profile
  ytd: {},               // 年初至今基准价快照 code -> {base, date}
  sectors: {},            // 美股行业分类快照 code -> {category, sector, industry}
  usSector: '',          // 当前美股行业筛选 ''=全部
  showMA: true,          // 均线 MA 显示
  showVol: true,         // 成交量副图显示
  showRsi: true,         // RSI 副图显示
  shareContext: 'page',  // 分享上下文：'page'=当前页面, 'kline'=K线个股, 'news'=单条新闻
  shareKl: null,         // K线分享时的标的信息 {code,name,price,change,changePct}
  shareNews: null,       // 单条新闻分享时的新闻对象
  institutions: null,     // 机构持仓数据
  curInstitution: null,  // 当前查看的机构
  earnRes: null,          // 财报结果（当天已发布）数据
  earnResFilter: 'released', // 'released' | 'beat' | 'miss' | 'all'
  earnResMonthMode: false,   // 「本月财报」搜索模式开关
  earnResMonthItems: null,   // 本月财报候选（来自财报日历缓存）
  earnResTimer: null,     // 财报结果自动刷新定时器（重抓财报数据）
  earnResReactTimer: null,// 财报结果股价反应定时器（分钟级，盘前/盘后实时）
  shareEarnItem: null,    // 「分享这条」时选中的单条财报
};

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

/* ------------------------------------------------ 工具 */
function cls(v) { return v > 0 ? 'up' : (v < 0 ? 'down' : 'flat'); }

function fmt(v, d = 2) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  return Number(v).toFixed(d);
}
function isETF(code, name) {
  const low = String(code || '').toLowerCase();
  const nm = String(name || '').toUpperCase();
  if (nm.includes('ETF')) return true;
  if (low.startsWith('sh')) {
    const n = low.slice(2, 4);
    if (['50','51','52','53','56','58'].includes(n)) return true;
  }
  if (low.startsWith('sz')) {
    const n = low.slice(2, 4);
    if (['15','16','18'].includes(n)) return true;
  }
  return false;
}

// ETF 不再作为顶部独立分类：A股 ETF 归入 A股，美股 ETF 归入美股
function normalizeMarket(code, market) {
  if (market !== 'etf') return market;
  const low = String(code || '').toLowerCase();
  return low.startsWith('us') ? 'us' : 'a';
}

function fmtPrice(v, market, code, name) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  const d = (market === 'etf' || isETF(code, name) || Math.abs(v) < 10) ? 3 : 2;
  return Number(v).toFixed(d);
}
function fmtSigned(v, d = 2) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  return (v > 0 ? '+' : '') + Number(v).toFixed(d);
}
function fmtNum(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US');
}

function logoUrl(ticker) {
  if (!ticker) return '';
  const t = String(ticker).toUpperCase().split(/[:.]/)[0];
  return `https://assets.parqet.com/logos/symbol/${encodeURIComponent(t)}`;
}
function logoPlaceholder(ticker) {
  const text = encodeURIComponent(String(ticker || '').slice(0, 2).toUpperCase());
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect fill='%23f3f4f6' width='40' height='40' rx='8'/%3E%3Ctext x='50%25' y='55%25' text-anchor='middle' fill='%236b7280' font-size='13' font-weight='600'%3E${text}%3C/text%3E%3C/svg%3E`;
}
function fmtQuoteTime(t) {
  if (!t) return '—';
  const s = String(t).trim();
  // 常见格式：20260731161432 / 2026-07-31 16:14:32
  if (/^\d{14}$/.test(s)) {
    return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)} ${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`;
  }
  return s;
}

function fmtVol(v) {
  if (!v && v !== 0) return '—';
  if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿股';
  if (v >= 1e4) return (v / 1e4).toFixed(2) + '万股';
  return Math.round(v) + '股';
}
function fmtAmt(v, cur) {
  if (!v && v !== 0) return '—';
  const s = cur === 'USD' ? '$' : (cur === 'HKD' ? 'HK$' : '¥');
  if (v >= 1e8) return s + (v / 1e8).toFixed(2) + '亿';
  if (v >= 1e4) return s + (v / 1e4).toFixed(2) + '万';
  return s + Math.round(v);
}

/* 市值：接口单位是「亿」（币种随市场走），≥ 1 万亿显示成万亿，避免 "$56491.91亿" 这种长串 */
function fmtMktCap(v, cur, market) {
  if (market === 'index') return '—';           // 指数没有市值
  if (v === null || v === undefined || isNaN(v)) return '—';
  const s = cur === 'USD' ? '$' : (cur === 'HKD' ? 'HK$' : '¥');
  const yi = Number(v);
  if (yi >= 1e4) return s + (yi / 1e4).toFixed(2) + '万亿';
  if (yi >= 1) return s + fmtNum(Math.round(yi)) + '亿';
  return s + fmtNum(Math.round(yi * 1e4)) + '万';
}

async function api(path, timeoutMs = 25000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(path, { cache: 'no-store', signal: ctrl.signal });
    return await r.json();
  } finally {
    clearTimeout(tid);
  }
}

/* ============================================================
   后端自动探测 + 无后端（纯静态公开站）兼容层
   - 本地跑 server.py 时走 /api/* 接口
   - 部署成静态站后自动回退：行情走腾讯 gtimg <script> 注入（实时），
     新闻/日历/财报读部署时生成的静态快照 JSON
   ============================================================ */
let _backendProbed = false, _hasBackend = false, _backendProbePromise = null;
let SNAP_TIME = null; // 快照数据生成时间
async function detectBackend() {
  if (_backendProbed) return _hasBackend;
  if (_backendProbePromise) return _backendProbePromise;
  _backendProbePromise = (async () => {
    try {
      const r = await fetch('/api/quotes?codes=usAAPL', { cache: 'no-store' });
      const j = await r.json();
      _hasBackend = !!(j && Array.isArray(j.data));
    } catch (e) {
      _hasBackend = false;
    }
    _backendProbed = true;
    return _hasBackend;
  })();
  return _backendProbePromise;
}

// 腾讯行情解析（字段与 server.py parse_quote_line 保持一致）
function gtimgParse(code, data) {
  const arr = String(data).split('~');
  const g = i => (i < arr.length ? arr[i] : '');
  const num = i => { const v = g(i); if (v === '' || v === '-') return null; const f = parseFloat(v); return isNaN(f) ? null : f; };
  const name = g(1);
  const symbol = g(2);
  const low = code.toLowerCase();
  let market = 'a';
  if (low.startsWith('hf_')) market = 'us';
  else if (low.startsWith('us')) market = (/ETF/i.test(name) ? 'etf' : 'us');
  else if (low.startsWith('hk')) market = 'hk';
  else if (low.startsWith('bj')) market = 'a';
  else if (low.startsWith('sh') || low.startsWith('sz')) {
    const n2 = low.slice(2);
    if (low.startsWith('sh') && n2.startsWith('000') && n2.length === 6) market = 'index';
    else if (low.startsWith('sz') && n2.startsWith('399')) market = 'index';
    else if (/ETF/i.test(name)) market = 'etf';
    else market = 'a';
  }
  const price = num(3), prevClose = num(4), open = num(5), high = num(33), lowv = num(34),
        change = num(31), changePct = num(32), volume = num(36), amount = num(37),
        turnover = num(38), pe = num(39), mktcap = num(45), pb = num(46);
  let volShares = volume, amtYuan = amount, currency;
  if ((market === 'a' || market === 'index' || isETF(code, name)) && !low.startsWith('us')) {
    volShares = volume != null ? volume * 100 : null;
    amtYuan = amount != null ? amount * 10000 : null;
    currency = 'CNY';
  } else if (low.startsWith('hk') || market === 'hk') currency = 'HKD';
  else currency = 'USD';
  let amplitude = null;
  if (high != null && lowv != null && prevClose) amplitude = Math.round((high - lowv) / prevClose * 100 * 100) / 100;
  const bids = [], asks = [];
  for (let i = 0; i < 5; i++) {
    bids.push({ price: g(9 + i * 2), vol: g(10 + i * 2) });
    asks.push({ price: g(19 + i * 2), vol: g(20 + i * 2) });
  }
  return { code, name, symbol, market, currency, price, prevClose: prevClose, open, high, low: lowv,
           change, changePct, volume: volShares, amount: amtYuan, turnover, pe, pb, mktcap,
           amplitude, time: g(30), bids, asks };
}

let _gtimgSeq = 0;
function fetchQuotesClient(codes) {
  return new Promise((resolve) => {
    // 期货(hf_)走新浪，静态站暂不拉取，避免无谓请求
    const req = codes.filter(c => !String(c).toLowerCase().startsWith('hf_'));
    if (!req.length) { resolve([]); return; }
    const seq = ++_gtimgSeq;
    const script = document.createElement('script');
    script.className = 'gtimg-feed';
    script.charset = 'gbk'; // 腾讯行情中文名为 GBK 编码，必须声明否则 A/港股名称乱码
    script.src = 'https://qt.gtimg.cn/q=' + encodeURIComponent(req.join(','));
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      try { script.remove(); } catch (e) {}
      const out = [];
      req.forEach(c => {
        const key = 'v_' + c;
        try { const raw = window[key]; if (raw) out.push(gtimgParse(c, raw)); } catch (e) {}
      });
      if (seq === _gtimgSeq) resolve(out);
    };
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);
    setTimeout(finish, 3500); // 兜底，避免接口无响应时卡死
  });
}

async function fetchJSON(name) {
  const r = await fetch(name, { cache: 'no-store' });
  return r.json();
}

async function loadYtdSnapshot() {
  // 公开站无后端：读取 ytd.json 快照，在客户端计算年初至今
  try {
    const j = await fetchJSON('ytd.json');
    S.ytd = (j && j.bases) ? j.bases : {};
  } catch (e) {
    S.ytd = {};
  }
}

function _calcYtd(code, price) {
  const y = S.ytd[code];
  if (!y || y.base == null || price == null || price === 0) return null;
  return (price - y.base) / y.base * 100;
}

async function loadSectorsSnapshot() {
  // 公开站无后端：读取 sectors.json 快照，给美股附加分类
  try {
    const j = await fetchJSON('sectors.json');
    S.sectors = (j && j.sectors) ? j.sectors : {};
  } catch (e) {
    S.sectors = {};
  }
}

function classifyCode(code) {
  const low = String(code).toLowerCase();
  if (low.startsWith('hf_')) return 'us';
  if (low.startsWith('us')) return 'us';
  if (low.startsWith('hk')) return 'hk';
  if (low.startsWith('bj')) return 'a';
  if (low.startsWith('sh') || low.startsWith('sz')) return 'a';
  return 'a';
}

// 浏览器端直接抓腾讯 K 线（web.ifzq.gtimg.cn 已开启 CORS）
async function fetchKlineClient(code, period, count) {
  const market = classifyCode(code);

  // 4H/6H/8H：公开站无后端，无法跨域获取 Yahoo 小时数据，回退到日K并提示
  if (period === 'h4' || period === 'h6' || period === 'h8') {
    const day = await fetchKlineClient(code, 'day', count);
    if (day.ok && day.data && day.data.length) {
      return { ok: true, type: 'day', note: '公开版暂不支持 ' + period.toUpperCase() + '，已切换为日K', data: day.data };
    }
    return { ok: false, type: 'day', note: '公开版暂不支持 ' + period.toUpperCase() + '，且无日K数据', data: [] };
  }

  if (period === 'minute') {
    // 分时接口：A/港股直接用原代码；美股不需要交易所后缀（带后缀反而取不到数据）
    const reqCode = code;
    const url = 'https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=' + encodeURIComponent(reqCode);
    const j = await (await fetch(url)).json();
    const d = (j.data && j.data[reqCode]) || {};
    const inner = d.data || {};
    const rows = inner.data || [];
    const qt = (d.qt && d.qt[reqCode]) || [];
    const prevClose = qt.length > 4 ? parseFloat(qt[4]) : null;
    const data = [];
    rows.forEach(r => {
      const parts = String(r).split(' ');
      if (parts.length < 3) return;
      data.push({ t: parts[0].slice(0, 2) + ':' + parts[0].slice(2), p: parseFloat(parts[1]), v: parseFloat(parts[2]) });
    });
    return { ok: true, type: 'minute', prevClose, date: inner.date || '', data };
  }

  let reqCode = code, base;
  if (market === 'us') {
    const q = S.quotes[code];
    if (q && q.symbol && q.symbol.indexOf('.') >= 0) {
      reqCode = 'us' + q.symbol;
    } else if (!code.includes('.')) {
      // 公开站没有后端 us_full_code，优先用纳斯达克后缀（覆盖绝大多数美股）
      reqCode = code + '.OQ';
    }
    base = 'https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get?param=';
  } else if (market === 'hk') {
    base = 'https://web.ifzq.gtimg.cn/appstock/app/hkfqkline/get?param=';
  } else {
    base = 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=';
  }
  const pd = (['day', 'week', 'month', 'year'].indexOf(period) >= 0) ? period : 'day';

  // 腾讯返回的 key 可能随 reqCode 变化；若带 .OQ 后缀返回空，回落到无后缀再试一次
  async function tryFetch(sym) {
    const url = base + encodeURIComponent(sym + ',' + pd + ',,,' + count + ',qfq');
    const j = await (await fetch(url)).json();
    const d = (j.data && j.data[sym]) || {};
    const rows = d['qfq' + pd] || d[pd] || [];
    const data = [];
    rows.forEach(r => {
      if (!Array.isArray(r) || r.length < 6) return;
      data.push({ d: r[0], o: parseFloat(r[1]), c: parseFloat(r[2]), h: parseFloat(r[3]), l: parseFloat(r[4]), v: parseFloat(r[5]) });
    });
    return data;
  }

  let data = await tryFetch(reqCode);
  if (!data.length && market === 'us' && reqCode.endsWith('.OQ')) {
    data = await tryFetch(code);
  }
  return { ok: true, type: pd, data };
}

// 公开站无后端时，搜索/导入只在本浏览器自选里匹配
function searchLocal(q) {
  const kw = q.trim().toLowerCase();
  if (!kw) return [];
  return S.stocks.filter(s =>
    (s.name || '').toLowerCase().includes(kw) ||
    (s.code || '').toLowerCase().includes(kw)
  ).map(s => ({ code: s.code, name: s.name || s.code, cat: s.market || 'a' })).slice(0, 12);
}

function resolveLocal(text) {
  const out = [], seen = new Set();
  String(text).split(/[\s,，;；\n\r]+/).map(t => t.trim().replace(/[（）()]/g, '')).filter(Boolean).forEach(tok => {
    let code = null;
    if (/^(sh|sz|bj|hk|us)\d{4,6}$/i.test(tok)) code = tok.toLowerCase();
    else if (/^\d{6}$/.test(tok)) code = (tok[0] === '6' || tok[0] === '0' || tok[0] === '3') ? (tok[0] === '6' ? 'sh' : 'sz') + tok : 'sh' + tok;
    else if (/^[A-Za-z]{1,6}$/.test(tok)) code = 'us' + tok.toUpperCase();
    if (code && !seen.has(code)) { seen.add(code); out.push({ code, name: code, market: classifyCode(code) }); }
  });
  return out;
}

function showPublicNote() {
  const el = $('#publicNote');
  if (!el) return;
  if (_hasBackend) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = '📡 公开版：行情为实时数据；新闻 / 市场日历 / 美股财报 / 业绩优选为发布时快照'
    + (SNAP_TIME ? '（更新于 ' + SNAP_TIME + '）' : '')
    + '，重新部署后刷新。';
}

/* ---------- 增量渲染工具：只在内容真的变了时才碰 DOM ---------- */
function setTxt(el, txt) {
  if (el._t !== txt) { el._t = txt; el.textContent = txt; }
}

// 管理某一「类名槽位」（如涨跌色、市场标签），互不干扰，也不会覆盖闪烁动画类
function setTok(el, slot, tok) {
  const k = '_k_' + slot;
  if (el[k] === tok) return;
  if (el[k]) el.classList.remove(el[k]);
  if (tok) el.classList.add(tok);
  el[k] = tok;
}

/* ---------- 价格跳动闪烁 ---------- */
const _lastPx = {};

/* 仅对「可见行」闪烁，避免长列表里对屏幕外的成百上千行无意义地跑动画 */
let _rowIO = null;
function ensureRowIO() {
  if (_rowIO || !('IntersectionObserver' in window)) return;
  _rowIO = new IntersectionObserver(entries => {
    for (const e of entries) e.target._vis = e.isIntersecting;
  }, { rootMargin: '140px 0px' });
}

function flash(el, key, price) {
  if (price === null || price === undefined || isNaN(price)) return;
  const prev = _lastPx[key];
  _lastPx[key] = price;
  if (prev === undefined || prev === price) return;
  // 屏幕外（或滚动容器外）的行不闪烁，省掉大量无谓动画
  const tr = el.closest && el.closest('tr');
  if (tr && tr._vis === false) return;
  const up = price > prev;
  const from = up ? 'rgba(255,82,82,0.42)' : 'rgba(38,196,124,0.42)';
  // 用 Web Animations API：不触发强制同步回流，彻底消除卡顿
  if (typeof el.animate === 'function') {
    if (el._fa) { try { el._fa.cancel(); } catch (e) {} }
    el._fa = el.animate(
      [{ backgroundColor: from }, { backgroundColor: 'rgba(0,0,0,0)' }],
      { duration: 600, easing: 'ease-out' }
    );
    return;
  }
  // 回退方案（极老浏览器）：类切换，但不强制 offsetWidth 回流
  const c = up ? 'fl-up' : 'fl-dn';
  el.classList.remove('fl-up', 'fl-dn');
  el.classList.add(c);
  clearTimeout(el._flt);
  el._flt = setTimeout(() => el.classList.remove('fl-up', 'fl-dn'), 700);
}

/* ---------- 交易时段 / 深色模式 / 智能轮询 ---------- */
const LS = {
  theme: 'kp_theme', interval: 'kp_interval', market: 'kp_market',
  sortKey: 'kp_sortKey', sortAsc: 'kp_sortAsc',
  candleStyle: 'kp_candle_style', tabOrder: 'kp_tab_order', editMode: 'kp_tab_edit'
};

// 多市场交易时段检测（A股 / 港股 / 美股盘前盘中盘后 / 24H期货商品）
function getGlobalMarketSession() {
  const n = new Date();
  const day = n.getDay();
  const isWknd = (day === 0 || day === 6);
  const t = n.getHours() * 60 + n.getMinutes();
  const aOpen = !isWknd && ((t >= 570 && t <= 690) || (t >= 780 && t <= 900));
  const hkOpen = !isWknd && ((t >= 570 && t <= 720) || (t >= 780 && t <= 960));
  const us = getUsMarketState();
  const usOpen = us.state === 'regular' || us.state === 'pre' || us.state === 'post';

  if (S.view === 'commodity') {
    return isWknd ? { open: false, label: '期货休市' } : { open: true, label: '期货 24H' };
  }
  if (S.market === 'us' || S.market === 'div' || S.market === 'etf') {
    return usOpen ? { open: true, label: '美股' + us.label.replace('交易中', '') } : { open: false, label: '美股休市' };
  }
  if (S.market === 'a' || S.market === 'pick') {
    return aOpen ? { open: true, label: 'A股交易中' } : { open: false, label: 'A股休市' };
  }
  if (S.market === 'hk') {
    return hkOpen ? { open: true, label: '港股交易中' } : { open: false, label: '港股休市' };
  }
  if (aOpen) return { open: true, label: 'A股交易中' };
  if (hkOpen) return { open: true, label: '港股交易中' };
  if (us.state === 'regular') return { open: true, label: '美股盘中' };
  if (us.state === 'pre') return { open: true, label: '美股盘前' };
  if (us.state === 'post') return { open: true, label: '美股盘后' };
  if (!isWknd) return { open: true, label: '外盘/期货' };
  return { open: false, label: '周末休市' };
}

function isMarketOpen() {
  return getGlobalMarketSession().open;
}

function updateMarketState() {
  const el = $('#mktState');
  if (!el) return;
  const sess = getGlobalMarketSession();
  setTxt(el, sess.label);
  setTok(el, 'st', sess.open ? 'open' : 'closed');
}

function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }

function chartTheme() {
  const acc = document.documentElement.getAttribute('data-accent') || 'blue';
  if (isDark()) {
    if (acc === 'black') {   // 纯黑主题（TradingView Pure Dark）
      return { bg: '#05070b', text: '#b2b5be', grid: '#131722', border: '#242834', cross: '#787b86', dim: '#787b86',
        wm: 'rgba(209,212,220,0.055)', crossBg: '#2a2e39',
        ma5: '#f5c842', ma10: '#ff9800', ma20: '#ab47bc', ma60: '#2962ff', rsi: '#9c6bff', avg: '#f5c842' };
    }
    // TradingView 经典深色终端配色（#131722 画布 + #1e222d 细网格 + #2a2e39 轴线）
    return { bg: '#131722', text: '#b2b5be', grid: '#1c202c', border: '#2a2e39', cross: '#787b86', dim: '#787b86',
      wm: 'rgba(209,212,220,0.055)', crossBg: '#2a2e39',
      ma5: '#f5c842', ma10: '#ff9800', ma20: '#ab47bc', ma60: '#2962ff', rsi: '#9c6bff', avg: '#f5c842' };
  }
  if (acc === 'pink') {      // 粉色主题（浅色基底）
    return { bg: '#fff8fb', text: '#8a4a67', grid: '#f6e2ec', border: '#e0b6cc', cross: '#c4739b', dim: '#bd92a8',
      wm: 'rgba(138,74,103,0.05)', crossBg: '#8a4a67',
      ma5: '#b45309', ma10: '#d97706', ma20: '#7c3aed', ma60: '#2563eb', rsi: '#db2777', avg: '#d97706' };
  }
  if (acc === 'cream') {     // 浅黄柔和（暖奶油纸感）
    return { bg: '#fffcf2', text: '#5a4a2f', grid: '#f0e6cd', border: '#d9c9a3', cross: '#a68b57', dim: '#a99a7c',
      wm: 'rgba(90,74,47,0.05)', crossBg: '#5a4a2f',
      ma5: '#b45309', ma10: '#d97706', ma20: '#7c3aed', ma60: '#2563eb', rsi: '#7e57c2', avg: '#b45309' };
  }
  return { bg: '#ffffff', text: '#434651', grid: '#eef0f5', border: '#d6dce6', cross: '#787b86', dim: '#787b86',
    wm: 'rgba(19,23,34,0.045)', crossBg: '#131722',
    ma5: '#d97706', ma10: '#ea580c', ma20: '#9333ea', ma60: '#2962ff', rsi: '#7e57c2', avg: '#d97706' };
}
function syncClr() {
  const t = chartTheme();
  CLR.bg = t.bg; CLR.text = t.text; CLR.grid = t.grid;
  CLR.border = t.border; CLR.cross = t.cross; CLR.dim = t.dim;
  CLR.wm = t.wm; CLR.crossBg = t.crossBg;
  // MA / RSI：用户自定义色优先，否则用 TradingView 风格默认色
  const mc = S.maColors || [null, null, null, null];
  CLR.ma5 = mc[0] || t.ma5; CLR.ma10 = mc[1] || t.ma10;
  CLR.ma20 = mc[2] || t.ma20; CLR.ma60 = mc[3] || t.ma60;
  CLR.rsi = S.rsiColor || t.rsi;
  CLR.avg = t.avg;
  // TradingView 经典红涨绿跌配色（饱和度与对比度平衡，影线清晰）
  if (isDark()) {
    UP = '#f23645'; DOWN = '#089981';
    UP_FILL = 'rgba(242,54,69,0.42)'; DOWN_FILL = 'rgba(8,153,129,0.42)';
  } else {
    UP = '#e53935'; DOWN = '#089981';
    UP_FILL = 'rgba(229,57,53,0.48)'; DOWN_FILL = 'rgba(8,153,129,0.48)';
  }
}
const THEME_CYCLE = ['cream', 'light', 'pink', 'blue', 'black'];   // v194：奶油黄(默认) / 白 / 粉 / 蓝 / 黑
function nextTheme() {
  const cur = document.documentElement.getAttribute('data-accent') || 'blue';
  return THEME_CYCLE[(THEME_CYCLE.indexOf(cur) + 1) % THEME_CYCLE.length];
}
function applyTheme(theme) {
  if (theme === 'dark') theme = 'blue';                     // 旧值迁移
  if (!THEME_CYCLE.includes(theme)) theme = 'cream';
  const cssTheme = (theme === 'light' || theme === 'pink' || theme === 'cream') ? 'light' : 'dark';
  document.documentElement.setAttribute('data-accent', theme);
  document.documentElement.setAttribute('data-theme', cssTheme);
  syncClr();
  const b1 = $('#btnTheme'); if (b1) b1.textContent = cssTheme === 'dark' ? '☀️' : '🌙';
  const tsel = $('#klThemeSel'); if (tsel) tsel.value = theme;
  applyChartTheme();
  if (S.cur && TV.built) {
    // 重画主图以套用新主题色（MA/网格等）
    if (S.kdata && S.kdata.ok) drawChart();
  }
  try { localStorage.setItem(LS.theme, theme); } catch (e) {}
}
function applyChartTheme() {
  if (!TV.built) return;
  const t = chartTheme();
  [TV.main, TV.vol, TV.rsi].forEach(c => {
    c.applyOptions({
      layout: { background: { type: 'solid', color: t.bg }, textColor: t.text },
      grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } },
      rightPriceScale: { borderColor: t.border },
      timeScale: { borderColor: t.border },
      crosshair: {
        vertLine: { color: t.cross, labelBackgroundColor: t.crossBg || '#2a2e39' },
        horzLine: { color: t.cross, labelBackgroundColor: t.crossBg || '#2a2e39' }
      }
    });
  });
  if (TV.main) {
    try { TV.main.applyOptions({ watermark: { color: t.wm || 'rgba(209,212,220,0.055)' } }); } catch (e) {}
  }
  if (TV.candle) { try { TV.candle.applyOptions(candleStyleOpts(S.candleStyle || 'solid')); } catch (e) {} }
  if (TV.trend && TV.trend.lines.length) renderTrend();   // 趋势线配色随主题走
}

/* 指标显示开关：MA / 成交量副图 / RSI 副图 */
function toggleIndicator(kind, btn) {
  const on = btn.classList.toggle('active');
  if (kind === 'ma') {
    S.showMA = on;
    MA_DEF.forEach(([k]) => { if (TV.ma[k]) TV.ma[k].applyOptions({ visible: on }); });
  } else if (kind === 'vol') {
    S.showVol = on;
    const el = $('#tvVol');
    if (el) { el.hidden = !on; tvResize(); }
  } else if (kind === 'rsi') {
    S.showRsi = on;
    const el = $('#tvRsi');
    if (el) { el.hidden = !on; tvResize(); }
  }
}

/* 休市自动降频（≥30s）；标签页隐藏时暂停轮询；仅在间隔真正变化时重建定时器 */
function effectiveInterval() {
  if (S.paused || S.interval === 0) return 0;
  return isMarketOpen() ? S.interval : Math.max(S.interval, 30000);
}
function restartTimer() {
  const eff = effectiveInterval();
  if (eff === S.timerInterval && (eff === 0 ? !S.timer : !!S.timer)) return;
  if (S.timer) { clearInterval(S.timer); S.timer = null; S.timerInterval = 0; }
  if (eff > 0) { S.timer = setInterval(frameRefresh, eff); S.timerInterval = eff; }
}
function frameRefresh() { refresh(); }

/* ------------------------------------------------ 优选基本面 */
async function loadPicks() {
  if (await detectBackend()) {
    try {
      const d = await api('/api/picks');
      (d.data || []).forEach(p => { S.picks[p.code] = p; });
    } catch (e) { /* 无优选数据时静默 */ }
  } else {
    // 公开站无后端：读取部署时生成的业绩优选快照，并合并到自选股列表
    try {
      const j = await fetchJSON('picks_detail.json');
      const arr = Array.isArray(j) ? j : (j.data || []);
      let changed = 0;
      arr.forEach(p => {
        if (!p || !p.code) return;
        S.picks[p.code] = p;
        const exist = S.stocks.find(s => s.code === p.code);
        if (!exist) {
          S.stocks.push({ code: p.code, name: p.name || p.code, market: 'a', tag: 'pick' });
          changed++;
        } else if (exist.tag !== 'pick') {
          exist.tag = 'pick';
          changed++;
        }
      });
      if (changed) { renderTabs(); renderTable(); }
    } catch (e) { /* 快照不存在时静默 */ }
  }
}

function pickTitle(code) {
  const p = S.picks[code];
  if (!p) return '业绩优选';
  return [
    `${p.industry || ''}　市值 ${p.cap}亿　PE ${p.pe ?? '—'}`,
    `2025 ROE ${p.roe2025}%　净利 ${p.np2025_yi}亿（同比 ${p.npGrow2025}%）`,
    `2026Q1 净利同比 ${p.npGrow2026Q1}%`,
    `年初至今 ${p.ytd}%　距一年高点 ${p.drawdown}%`
  ].join('\n');
}

/* ------------------------------------------------ 自选表 */
async function loadWatchlist() {
  if (await detectBackend()) {
    const d = await api('/api/watchlist');
    S.stocks = d.stocks || [];
  } else {
    try {
      const j = await fetchJSON('watchlist.json');
      S.stocks = j.stocks || [];
    } catch (e) { S.stocks = []; }
    // 公开站无后端：优先用本浏览器本地保存的自定义自选
    try {
      const local = localStorage.getItem('kanpan_stocks');
      if (local) { const arr = JSON.parse(local); if (Array.isArray(arr)) S.stocks = arr; }
    } catch (e) {}
  }
  // ETF 分类已移除：旧数据做迁移
  S.stocks.forEach(s => { s.market = normalizeMarket(s.code, s.market); });
  renderTabs();
}

async function saveWatchlist() {
  if (await detectBackend()) {
    await fetch('/api/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stocks: S.stocks })
    });
  } else {
    try { localStorage.setItem('kanpan_stocks', JSON.stringify(S.stocks)); } catch (e) {}
  }
  renderTabs();
}

function filtered() {
  let list = S.stocks;
  if (S.market === 'all') {
    list = S.stocks;
  } else if (S.market === 'div') {
    // 「高股息」tab：固定展示美股高股息 ETF + 个股（虚拟标的，非用户自选）
    list = DIV_LIST;
  } else if (S.market === 'etf') {
    // 「美股ETF」tab：按 AUM 倒序的约 240 只 US 主流 ETF（虚拟标的）
    list = ETF_LIST;
  } else if (S.market === 'index') {
    // 「指数」tab 固定展示全球主要大盘指数，不再依赖用户自选的指数股
    list = INDEX_TABLE_STOCKS.map(s => ({
      code: s.code,
      name: s.name,
      market: 'index',
      kcode: s.kcode,
      virtual: true
    }));
  } else {
    list = S.stocks.filter(s => (s.market || 'a') === S.market);
  }
  // 美股行业 chip 二次过滤
  if (S.market === 'us' && S.usSector) {
    list = list.filter(s => {
      const q = S.quotes[s.code] || {};
      const cat = q.category || (S.sectors[s.code] || {}).category || '';
      return cat === S.usSector;
    });
  }
  return list;
}

function renderTabs() {
  const cnt = { all: S.stocks.length, a: 0, hk: 0, us: 0, index: INDEX_TABLE_STOCKS.length, div: DIV_LIST.length, etf: ETF_LIST.length };
  S.stocks.forEach(s => {
    const m = s.market || 'a';
    if (cnt[m] !== undefined) cnt[m]++;
  });
  $$('#tabs .tab').forEach(t => {
    const m = t.dataset.market;
    const v = t.dataset.view;
    if (m) t.querySelector('em').textContent = cnt[m] ?? 0;
    const active = (v && v === S.view) || (!v && !S.view && m === S.market);
    t.classList.toggle('active', active);
  });
}

/* ------------------------------------------------ 行情刷新
   v194 性能分层。实测基线：单次请求 1527 个代码 / 966KB，冷启动首屏白等 ~3s，
   解析 + 逐行更新 1193 行 DOM 造成 387ms 主线程长任务（开盘每 3s 一次）。
   ① fast：指数条 + 当前视口可见行 + 当前 tab 特需（约 30~120 个）—— 首屏/每轮轮询只等它；
   ② full：原全量清单 —— 后台补齐（首次立即、之后每 30s），不阻塞界面。
   服务端按单只代码缓存 + 先旧后新，拆批不会增加上游压力。 */
let _refreshInFlight = false;
let _lastFullAt = 0;
let _firstRefreshDone = false;

// 仅对可见区最多 80 行拉取实时行情，彻底消除 1500+ 代码全量请求造成的浏览器/CPU 卡死
function visibleStockCodes(limit = 90) {
  if (S.view) return [];
  const tb = $('#tbody');
  if (!tb || !tb.children.length) return filtered().slice(0, 60).map(s => s.code);
  const out = [];
  for (let i = 0; i < tb.children.length && out.length < limit; i++) {
    const tr = tb.children[i];
    if (tr._vis !== false && tr.dataset.code) out.push(tr.dataset.code);
  }
  return out;
}

// 顶部常驻全球行情条（核心基准一览：A股/港股/美股/外汇/黄金/原油）
const TOP_TICKER_CODES = [
  { code: 'sh000001', label: '上证' },
  { code: 'sz399006', label: '创业板' },
  { code: 'hkHSI',    label: '恒生' },
  { code: 'usINX',    label: '标普500' },
  { code: 'usIXIC',   label: '纳指' },
  { code: 'usDJI',    label: '道指' },
  { code: 'fx_DINIW', label: '美元指数' },
  { code: 'hf_GC',    label: '现货黄金' },
  { code: 'hf_CL',    label: 'WTI原油' },
  { code: 'hf_NQ',    label: '纳指期' },
];
const _topTickerEls = {};

function renderTopTicker() {
  const bar = $('#indexBar');
  if (!bar) return;
  if (!bar.dataset.built) {
    const frag = document.createDocumentFragment();
    TOP_TICKER_CODES.forEach(item => {
      const el = document.createElement('div');
      el.className = 'tk-item';
      el.dataset.code = item.code;
      el.innerHTML = '<span class="tk-n"></span><span class="tk-v">—</span><span class="tk-p">—</span>';
      el.children[0].textContent = item.label;
      _topTickerEls[item.code] = { box: el, v: el.children[1], p: el.children[2] };
      frag.appendChild(el);
    });
    bar.innerHTML = '';
    bar.appendChild(frag);
    bar.dataset.built = '1';
  }
  TOP_TICKER_CODES.forEach(item => {
    const e = _topTickerEls[item.code];
    if (!e) return;
    const q = S.quotes[item.code];
    const has = !!(q && q.price != null);
    const pct = has ? q.changePct : null;
    const c = has ? cls(pct) : 'flat';
    setTxt(e.v, has ? fmt(q.price, 2) : '—');
    setTok(e.v, 'col', c);
    setTxt(e.p, has && pct != null ? fmtSigned(pct, 2) + '%' : '—');
    setTok(e.p, 'col', c);
    e.box.classList.toggle('active', S.cur === item.code);
    if (has) flash(e.box, 'tk:' + item.code, q.price);
  });
}

function fastQuoteCodes() {
  const all = TOP_TICKER_CODES.map(i => i.code);
  if (S.market === 'us') all.push(...US_PREPOST_STOCKS);
  if (S.market === 'index') all.push(...INDEXES.map(i => i.code), ...INDEX_TABLE_STOCKS.map(s => s.code));
  else if (S.market === 'div') all.push(...DIV_LIST.slice(0, S._pageLimit || 80).map(s => s.code));
  else if (S.market === 'etf') all.push(...ETF_LIST.slice(0, S._pageLimit || 80).map(s => s.code));
  if (S.view === 'commodity') all.push(...COMMODITY_CODES);
  all.push(...visibleStockCodes(90));
  if (S.cur) all.push(S.cur);
  return [...new Set(all)];
}

async function fetchQuoteBatch(codes) {
  if (await detectBackend()) {
    const d = await api('/api/quotes?codes=' + encodeURIComponent(codes.join(',')));
    if (!d.ok) throw new Error(d.error || 'error');
    return d.data;
  }
  let arr = await fetchQuotesClient(codes);
  // 公开站无后端：加密/外汇/贵金属/指数新品种读 TickDB 快照（由 gen_tickdb_snapshot.py 生成，不暴露 Key）
  try {
    const snap = await fetchJSON('tickdb_watch.json');
    if (snap && snap.quotes) arr = arr.concat(Object.keys(snap.quotes).map(k => snap.quotes[k]));
  } catch (e) {}
  return arr;
}

function mergeQuotes(quotesArr) {
  if (!S._dirtyQuotes) S._dirtyQuotes = new Set();
  quotesArr.forEach(q => {
    if (!q || !q.code) return;
    const prev = S.quotes[q.code];
    if (!prev || prev.price !== q.price || prev.changePct !== q.changePct ||
        prev.volume !== q.volume || prev.amount !== q.amount || prev.time !== q.time ||
        prev.mktcap !== q.mktcap) {
      S._dirtyQuotes.add(q.code);
    }
    S.quotes[q.code] = q;
  });
  // 用行情回填缺失的名称/分类
  let dirty = false;
  S.stocks.forEach(s => {
    const q = S.quotes[s.code];
    if (q && q.name && s.name !== q.name) { s.name = q.name; dirty = true; }
    // 仅当本地未声明 market 或声明为默认 A 股时，才用行情回填；
    // 避免腾讯源把 crypto/fx/metal/index 新品种错误覆盖成 'a'
    if (q && q.market && (!s.market || s.market === 'a') && q.market !== 'a') {
      s.market = normalizeMarket(s.code, q.market);
      dirty = true;
    }
  });
  if (dirty) renderTabs();
}

function paintQuotes() {
  try {
    renderTopTicker();
    if (!S.view) {
      if (S.market === 'index') {
        renderIndexes();
        renderIndexGrid();
      } else {
        renderTable(false);
        if (S.market === 'us') updateUsPrePost();
      }
    } else if (S.view === 'commodity') {
      // 大宗商品卡片：只在当前正显示该 tab 时更新一次，不再重复调用 showView
      renderCommodity();
    }
    if (S.cur) updateKlHeader();
    updateMarketState();
  } catch (e) {
    console.error('[render]', e);
  }
}

async function runFullQuotes() {
  try {
    const arr = await fetchQuoteBatch(allQuoteCodes());
    mergeQuotes(arr);
    paintQuotes();          // 分帧重绘，不会阻塞主线程
    _lastFullAt = Date.now();
  } catch (e) { /* 后台补齐失败不影响主流程，下一轮再试 */ }
}

async function refresh() {
  if (_refreshInFlight) return;                 // 防 3s 轮询 / 手动刷新叠加
  _refreshInFlight = true;
  const isFirst = !_firstRefreshDone;
  // 骨架屏：只在「首次加载」（表格尚未渲染过）时显示 shimmer。
  // ⚠ 轮询刷新绝不能加 grid-loading —— 该状态含 color:transparent!important，
  //   每 2 秒挂一次会让整张表的文字周期性集体消失。
  const _scrollEl = document.querySelector('.table-scroll');
  const _skeleton = !!(_scrollEl && !_scrollEl.dataset.painted);
  if (_skeleton) _scrollEl.classList.add('grid-loading');
  try {
    const quotesArr = await fetchQuoteBatch(fastQuoteCodes());
    mergeQuotes(quotesArr);
    $('#statusDot').classList.remove('err');
    const ut = $('#updateTime');
    ut.classList.remove('err');
    ut.textContent = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    ut.title = SL('最近更新时间', 'Last updated');
  } catch (e) {
    $('#statusDot').classList.add('err');
    const ut = $('#updateTime');
    if (ut) {
      ut.classList.add('err');
      ut.textContent = '刷新失败，点此重试';
      ut.title = (e && e.message) ? ('数据刷新失败：' + e.message) : '数据刷新失败，点击可重试';
    }
  } finally {
    // 骨架屏：数据渲染完成后移除 shimmer（finally 保证异常时也能摘掉）
    if (_skeleton && _scrollEl) {
      _scrollEl.dataset.painted = '1';
      _scrollEl.classList.remove('grid-loading');
    }
  }
  paintQuotes();
  restartTimer();
  _refreshInFlight = false;
  _firstRefreshDone = true;
}

const _idxEls = {};
function buildIndexRow(list, clsName) {
  const row = document.createElement('div');
  row.className = 'idx-row ' + clsName;
  list.forEach(i => {
    const d = document.createElement('div');
    d.className = 'idx';
    d.dataset.code = i.code;
    d.innerHTML = '<div class="n"></div><div class="v"></div><div class="c"></div>';
    d.firstChild.textContent = i.label;
    _idxEls[i.code] = { box: d, v: d.children[1], c: d.children[2] };
    row.appendChild(d);
  });
  return row;
}
function renderIndexes() {
  const bar = $('#indexSection');
  // 首次构建 DOM，之后只更新数值，避免每次轮询整条重建
  if (!bar.childElementCount) {
    // 第一排：国内 + 美股核心（共 12 个，整齐对称）
    bar.appendChild(buildIndexRow(DOMESTIC_INDEXES.concat(OVERSEAS_INDEXES), 'row1'));
    // 第二排：全球各大洲指数（共 12 个）
    bar.appendChild(buildIndexRow(GLOBAL_INDEXES, 'row2'));
  }
  INDEXES.forEach(i => {
    const e = _idxEls[i.code];
    if (!e) return;
    const q = S.quotes[i.code];
    const pct = q ? q.changePct : null;
    const c = cls(pct);
    setTxt(e.v, q ? fmt(q.price, 2) : '—');
    setTok(e.v, 'col', c);
    setTxt(e.c, q ? fmtSigned(q.change, 2) + '  ' + fmtSigned(pct, 2) + '%' : '—');
    setTok(e.c, 'col', c);
    e.box.classList.toggle('active', S.cur === i.code);
    flash(e.box, 'idx:' + i.code, q ? q.price : null);
  });
}

function renderPickBanner() {
  const b = $('#pickBanner');
  if (b) b.hidden = true;
}

/* ------------------------------------------------ 市场日历 / 市场消息 */
// 最近一次「真正生效」的视图，仅在视图真正切换时启停定时器与加载数据，
// 避免行情轮询把新闻/信号/财报/X消息的自动刷新定时器不断重置。
let _shownView;

function showView(view) {
  const changed = (view !== _shownView);
  $('#grid').hidden = view !== null;
  $('#indexGrid').hidden = true;
  $('#empty').hidden = true;
  const pb = $('#pickBanner'); if (pb) pb.hidden = true;
  const msum = $('#marketSummary');
  if (msum) msum.hidden = view !== null;
  if (view !== null) {
    const uspp = $('#usPrePostBar'); if (uspp) uspp.hidden = true;
    const ussb = $('#usSectorBar'); if (ussb) ussb.hidden = true;
    const idxSec = $('#indexSection'); if (idxSec) idxSec.hidden = true;
    const lmb = $('#loadMoreBar'); if (lmb) lmb.hidden = true;
  }
  $('#marketPanel').hidden = view !== 'calendar';
  const np = $('#newsPanel'); if (np) np.hidden = true;
  $('#earningsPanel').hidden = view !== 'earnings';
  $('#signalsPanel').hidden = view !== 'signals';
  $('#institutionsPanel').hidden = view !== 'institutions';
  $('#earnResPanel').hidden = view !== 'earnres';
  $('#commodityPanel').hidden = view !== 'commodity';
  $('#xnewsPanel').hidden = view !== 'xnews';
  $('#usannPanel').hidden = view !== 'usann';
  const w24p = $('#wire24Panel'); if (w24p) w24p.hidden = view !== 'wire24';
  if (!changed) return;
  _shownView = view;
  if (view === 'news') startNewsTimer(); else stopNewsTimer();
  if (view === 'signals') startSignalsTimer(); else stopSignalsTimer();
  if (view === 'earnres') { loadEarnRes(false); startEarnResTimer(); } else stopEarnResTimer();
  if (view === 'commodity') { renderCommodity(); refresh(); }
  if (view === 'xnews') { loadXnews(false); startXnewsTimer(); } else stopXnewsTimer();
  if (view === 'usann') { loadUsann(false); startUsannTimer(); } else stopUsannTimer();
  if (view === 'wire24') { loadWire24(false); startWire24Timer(); } else stopWire24Timer();
  if (view !== 'earnings') closeGlobalShare();
}

async function loadCalendar() {
  if (S.calendar) { renderCalendar(); return; }
  try {
    if (await detectBackend()) {
      const d = await api('/api/calendar');
      S.calendar = d.data || { report: [], aShareIPO: [] };
    } else {
      // 公开站无后端：财报沿用 calendar.json，A股打新用 calendar.json 的 ipo 字段
      let cal = { data: { report: [], ipo: [] } };
      try { cal = await fetchJSON('calendar.json'); } catch (e) {}
      S.calendar = {
        report: (cal.data && cal.data.report) || [],
        aShareIPO: (cal.data && cal.data.ipo) || [],
      };
      SNAP_TIME = SNAP_TIME || (cal.data && cal.data.generatedAt) || null;
    }
  } catch (e) {
    S.calendar = { report: [], aShareIPO: [] };
  }
  renderCalendar();
  showPublicNote();
}

function renderCalendar() {
  const data = S.calendar || { report: [], aShareIPO: [] };
  const reportBody = $('#reportTable tbody');
  const aShareIPOBody = $('#aShareIPOTable tbody');

  $('#reportEmpty').hidden = data.report.length > 0;
  reportBody.innerHTML = data.report.map(x => `
    <tr>
      <td>${x.appointDate || '—'}</td>
      <td>${x.code || '—'}</td>
      <td>${tw(x.name || '—')}</td>
      <td>${tw(x.market || '—')}</td>
    </tr>`).join('');

  const aShareIPO = data.aShareIPO || [];
  $('#aShareIPOEmpty').hidden = aShareIPO.length > 0;
  aShareIPOBody.innerHTML = aShareIPO.map(x => {
    const marketLabel = x.market === '1' ? '可转债' : (x.market === '0' ? 'A股新股' : (x.market || '—'));
    return `<tr>
      <td>${x.date || '—'}</td>
      <td>${x.type || '—'}</td>
      <td class="ipo-name">${tw(x.name || '—')}</td>
      <td>${x.code || '—'}</td>
      <td>${marketLabel}</td>
    </tr>`;
  }).join('');
}

async function loadNews(force) {
  if (!force && S.news) { renderNews(); return; }
  try {
    if (await detectBackend()) {
      const d = await api('/api/news');
      S.news = d.data || [];
    } else {
      const j = await fetchJSON('news.json');
      S.news = j.data || [];
      SNAP_TIME = SNAP_TIME || j.generatedAt || null;
    }
  } catch (e) {
    S.news = S.news || [];
  }
  renderNews();
  showPublicNote();
}

function setNewsFilter(mode) {
  S.newsFilter = mode;
  $('#newsFilterImportant').classList.toggle('active', mode === 'important');
  $('#newsFilterAll').classList.toggle('active', mode === 'all');
  renderNews();
}

function refreshNewsNow() {
  loadNews(true);
}

function startNewsTimer() {
  stopNewsTimer();
  S.newsTimer = setInterval(() => loadNews(true), 30000);
}

function stopNewsTimer() {
  if (S.newsTimer) { clearInterval(S.newsTimer); S.newsTimer = null; }
}

/* ------------------------------------------------ 市场信号 */
async function loadSignals(force) {
  const loading = $('#signalsLoading');
  const empty = $('#signalsEmpty');
  const table = $('#signalsTable');
  try {
    if (await detectBackend()) {
      if (force || !S.signals) {
        loading.hidden = false;
        const d = await api('/api/market_signals');
        S.signals = d || { data: [], scanning: false };
        loading.hidden = true;
      }
    } else {
      // 公开站无后端：读取生成时快照
      const j = await fetchJSON('market_signals.json');
      S.signals = j || { data: [] };
      SNAP_TIME = SNAP_TIME || j.generatedAt || null;
    }
  } catch (e) {
    S.signals = S.signals || { data: [] };
    loading.hidden = true;
  }
  renderSignals();
  showPublicNote();
}

function renderSignals() {
  const wrap = S.signals || { data: [], scanning: false, scanDoneAt: null, updatedAt: null };
  const list = wrap.data || [];
  const count = list.length;
  const countEl = $('#signalsCount');
  if (countEl) countEl.textContent = count || '—';

  const statusEl = $('#signalsStatus');
  if (statusEl) {
    if (wrap.scanning) {
      statusEl.textContent = '扫描中…';
      statusEl.className = 'signals-status scanning';
    } else if (wrap.scanDoneAt) {
      statusEl.textContent = '上次扫描：' + wrap.scanDoneAt;
      statusEl.className = 'signals-status';
    } else if (wrap.updatedAt) {
      statusEl.textContent = '更新于：' + wrap.updatedAt;
      statusEl.className = 'signals-status';
    } else {
      statusEl.textContent = '';
    }
  }

  const loading = $('#signalsLoading');
  const empty = $('#signalsEmpty');
  const tbody = $('#signalsTable tbody');
  loading.hidden = !wrap.scanning;
  empty.hidden = list.length > 0;
  tbody.innerHTML = list.map(x => {
    const signalClass = sigTypeClass(x);
    return `<tr>
      <td><a href="javascript:void(0)" class="sig-link" onclick="openSignalsStock('${x.code || ''}')">${x.symbol || x.code || '—'}</a></td>
      <td>${tw(x.name || '—')}</td>
      <td class="num">${x.price != null ? x.price.toFixed(2) : '—'}</td>
      <td class="num">${x.mktcap != null ? x.mktcap.toLocaleString('en-US', {maximumFractionDigits: 0}) : '—'}</td>
      <td><span class="sig-tag ${signalClass}">${sigTypeLabel(x.type, x.pos, x.level)}</span></td>
      <td class="num">${x.confidence != null ? (x.confidence * 100).toFixed(0) + '%' : '—'}</td>
      <td class="num">${x.ema60 != null && x.ema99 != null ? '60:' + x.ema60.toFixed(2) + ' / 99:' + x.ema99.toFixed(2)
        : (x.neckline != null ? x.neckline.toFixed(2) : (x.rsi2 != null ? 'RSI ' + x.rsi2 : '—'))}</td>
      <td class="num">${x.barsAgo != null ? x.barsAgo + ' 日' : (x.span != null ? x.span + ' 日' : '—')}</td>
      <td>${x.date || '—'}</td>
    </tr>`;
  }).join('');
}

function openSignalsStock(code) {
  if (!code) return;
  S.cur = code;
  openKl(code);
}

function refreshSignalsNow() {
  api('/api/market_signals_refresh').catch(() => {});
  loadSignals(true);
}

function startSignalsTimer() {
  stopSignalsTimer();
  S.signalsTimer = setInterval(() => loadSignals(true), 60000);
}

function stopSignalsTimer() {
  if (S.signalsTimer) { clearInterval(S.signalsTimer); S.signalsTimer = null; }
}

/* ------------------------------------------------ 财报结果（当天已发布） */
async function loadEarnRes(force = false) {
  const loading = $('#earnResLoading');
  const list = $('#earnResList');
  const empty = $('#earnResEmpty');
  const status = $('#earnResStatus');
  // 子 tab 事件（懒绑定一次）
  const bar = $('.er-subtabs');
  if (bar && !bar._erBound) {
    bar._erBound = true;
    bar.addEventListener('click', e => {
      const b = e.target.closest('.er-subtab');
      if (!b || !b.dataset.er) return;
      // 点子 tab 自动退出「本月财报」模式
      if (S.earnResMonthMode) toggleEarnResMonth(false);
      S.earnResFilter = b.dataset.er;
      renderEarnRes();
    });
  }
  // 「本月财报」按钮（懒绑定一次）
  const mbtn = $('#earnResMonthBtn');
  if (mbtn && !mbtn._erBound) {
    mbtn._erBound = true;
    mbtn.onclick = () => toggleEarnResMonth();
    const ms = $('#earnResMonthSearch');
    if (ms) ms.addEventListener('input', () => renderEarnResMonth());
  }
  if (!S.earnRes || force) {
    if (loading) loading.hidden = false;
    if (empty) empty.hidden = true;
    try {
      const d = await api('/api/earnings_results');
      if (!d.ok) throw new Error(d.error || 'error');
      S.earnRes = d.data || {};
    } catch (e) {
      S.earnRes = { items: [], error: String((e && e.message) || e) };
    }
    if (loading) loading.hidden = true;
  }
  renderEarnRes();
  // 后端首次无缓存时返回 loading 占位 → 3 秒后自动重试一次
  if (S.earnRes && S.earnRes.loading) {
    if (status) status.textContent = t('earnres.loading');
    clearTimeout(S._erRetry);
    S._erRetry = setTimeout(() => loadEarnRes(true), 3000);
  }
}

/* 「本月财报」搜索：拉取财报日历（后端缓存覆盖过去3天+未来30天，必含整个本月），
   按当前月份过滤，支持代码/名称关键词搜索。 */
async function toggleEarnResMonth(force) {
  const on = (force === undefined) ? !S.earnResMonthMode : !!force;
  S.earnResMonthMode = on;
  const btn = $('#earnResMonthBtn');
  const mbar = $('#earnResMonthBar');
  const mlist = $('#earnResMonthList');
  const list = $('#earnResList');
  const empty = $('#earnResEmpty');
  if (btn) btn.classList.toggle('active', on);
  if (!on) {
    if (mbar) mbar.hidden = true;
    if (mlist) { mlist.hidden = true; mlist.innerHTML = ''; }
    if (list) list.hidden = false;
    if (empty) empty.hidden = true;
    renderEarnRes();
    return;
  }
  // 进入本月模式
  if (list) list.hidden = true;
  if (empty) empty.hidden = true;
  if (mbar) mbar.hidden = false;
  if (mlist) { mlist.hidden = false; mlist.innerHTML = `<div class="er-month-loading">${SL('加载财报日历…', 'Loading calendar…')}</div>`; }
  try {
    if (!S.earnings) await loadEarnings();
  } catch (e) { /* 容错：下方按空数据处理 */ }
  const ym = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
  S.earnResMonthItems = (S.earnings || []).filter(x => (x.date || '').startsWith(ym));
  renderEarnResMonth();
}

function renderEarnResMonth() {
  const box = $('#earnResMonthList');
  const cntEl = $('#earnResMonthCount');
  if (!box || !S.earnResMonthMode) return;
  const kw = (($('#earnResMonthSearch') || {}).value || '').trim().toLowerCase();
  let items = S.earnResMonthItems || [];
  if (kw) {
    items = items.filter(x =>
      String(x.symbol || '').toLowerCase().includes(kw) ||
      String(x.name || '').toLowerCase().includes(kw) ||
      String(x.cnName || '').toLowerCase().includes(kw));
  }
  if (cntEl) {
    const ymLabel = (() => { const d = new Date(); return d.getFullYear() + '年' + (d.getMonth() + 1) + '月'; })();
    cntEl.textContent = SL(ymLabel + ' ' + items.length + ' 只', `${items.length} in month`);
  }
  if (!items.length) {
    box.innerHTML = `<div class="er-month-loading">${kw ? SL('没有匹配的公司', 'No matches') : SL('本月暂无财报数据', 'No earnings this month')}</div>`;
    return;
  }
  const timeOrder = t => (t === 'time-after-hours' ? 0 : (t === 'time-pre-market' ? 1 : 2));
  const timeTxt = t => (t === 'time-after-hours' ? SL('盘后', 'After-Hrs') : (t === 'time-pre-market' ? SL('盘前', 'Pre-Mkt') : SL('时间未定', 'TBD')));
  const capOf = s => {
    if (!s) return -1;
    const m = String(s).replace(/[$,\s]/g, '').match(/^([\d.]+)([B|T|M]?)$/i);
    if (!m) return -1;
    const n = parseFloat(m[1]);
    const u = (m[2] || '').toUpperCase();
    return u === 'T' ? n * 1e12 : (u === 'B' ? n * 1e9 : (u === 'M' ? n * 1e6 : n));
  };
  const today = todayStr();
  const sorted = items.slice().sort((a, b) => {
    if (a.date !== b.date) return (a.date || '') < (b.date || '') ? -1 : 1;
    const ta = timeOrder(a.time), tb = timeOrder(b.time);
    if (ta !== tb) return ta - tb;
    return capOf(b.marketCap) - capOf(a.marketCap);
  });
  box.innerHTML = `<div class="er-month-table"><div class="er-mt-head">
      <span>${SL('日期', 'Date')}</span><span>${SL('时段', 'Time')}</span><span>${SL('代码', 'Symbol')}</span>
      <span>${SL('公司', 'Company')}</span><span>${SL('EPS 预期', 'EPS Est.')}</span><span>${SL('状态', 'Status')}</span>
    </div>` + sorted.map(x => {
    const st = x.status;
    const stTxt = st === 'today' ? SL('今日', 'Today') : (st === 'past' ? SL('已发布', 'Released') : SL('待发布', 'Upcoming'));
    const stCls = st === 'today' ? 'today' : (st === 'past' ? 'past' : 'up');
    const dCls = x.date === today ? ' is-today' : (x.date < today ? ' is-past' : '');
    const cn = tw(x.cnName || '');
    return `<div class="er-mt-row${dCls}">
      <span class="c-date">${x.date ? x.date.slice(5) : '—'}</span>
      <span class="c-time">${timeTxt(x.time)}</span>
      <span class="c-sym"><a href="javascript:void(0)" onclick="openEarningsStock('${x.symbol || ''}')" title="${SL('查看', 'View')} ${x.symbol || ''} 日线图">${x.symbol || '—'}</a></span>
      <span class="c-name" title="${tw(x.name || '')}">${cn || tw(x.name || '—')}</span>
      <span class="c-eps">${x.epsForecast || '—'}</span>
      <span class="c-st er-mt-st ${stCls}">${stTxt}</span>
    </div>`;
  }).join('') + `</div>`;
}

function startEarnResTimer() {
  stopEarnResTimer();
  S.earnResTimer = setInterval(() => loadEarnRes(true), 120000);      // 2 分钟：重抓财报数据（配合后端 3 分钟预热，新财报 ~5 分钟内上屏）
  S.earnResReactTimer = setInterval(refreshEarnResReactions, 60000);  // 1 分钟：只刷新股价反应
}
function stopEarnResTimer() {
  if (S.earnResTimer) { clearInterval(S.earnResTimer); S.earnResTimer = null; }
  if (S.earnResReactTimer) { clearInterval(S.earnResReactTimer); S.earnResReactTimer = null; }
}

/* 发布后涨跌：渲染「时段标签 + 百分比」。
   时段由后端按美东时钟判定（盘后 / 盘前 / 盘中 / 收盘），必须显示出来——
   否则「-5.38%」这种常规时段数字会被误读成财报发布后的反应。 */
function erReactHtml(x) {
  const rp = x.reactionPct;
  if (rp == null) return { cls: 'flat', html: '—', title: '' };
  const cls = (rp > 0.1) ? 'up' : (rp < -0.1 ? 'down' : 'flat');
  const ph = x.reactionPhase ? phaseLabel(x.reactionPhase) : '';
  const html = (ph ? `<small class="er-react-ph">${ph}</small>` : '') + fmtPctSigned(rp, 2);
  const t2 = (x.reactionTime && x.reactionTime !== '实时') ? x.reactionTime : '';
  const title = [ph, t2].filter(Boolean).join(' · ');
  return { cls, html, title };
}

/* 纯文本版（分享文字 / 分享图用）：「盘后 +4.13%」这种读法 */
function erReactText(x, d = 2) {
  if (x.reactionPct == null) return '';
  const ph = x.reactionPhase ? phaseLabel(x.reactionPhase) + ' ' : '';
  return ph + fmtPctSigned(x.reactionPct, d);
}

/* 轻量刷新：只重取「发布后涨跌」，就地更新 DOM（不整表重绘，避免闪烁与丢滚动位置） */
async function refreshEarnResReactions() {
  if (S.view !== 'earnres') return;
  const items = (S.earnRes && S.earnRes.items) || [];
  if (!items.length) return;
  let map = null;
  try {
    const d = await api('/api/earnings_results_reactions');
    if (d && d.ok && d.data) map = d.data;
  } catch (e) {}
  if (!map) return;

  const bySym = {};
  items.forEach(x => { bySym[(x.symbol || '').toUpperCase()] = x; });
  let patched = 0;
  Object.keys(map).forEach(sym => {
    const x = bySym[sym], r = map[sym];
    if (!x || !r || r.reactionPct == null) return;
    x.reactionPct = r.reactionPct;
    x.tag = r.tag;
    x.reactionPhase = r.phase || '';
    x.reactionTime = r.extTime || '';
    patched++;
  });
  if (!patched) return;

  const list = $('#earnResList');
  if (!list) return;
  list.querySelectorAll('.er-card').forEach(card => {
    const x = bySym[(card.dataset.sym || '').toUpperCase()];
    if (!x) return;
    const el = card.querySelector('.er-react');
    if (el) {
      const rr = erReactHtml(x);
      el.className = 'er-react ' + rr.cls;
      el.innerHTML = rr.html;
      if (rr.title) el.title = rr.title; else el.removeAttribute('title');
    }
    const tg = card.querySelector('.er-tag');
    if (tg && x.released) {
      if (x.tag === '利多') { tg.className = 'er-tag good'; tg.textContent = tw('利多'); }
      else if (x.tag === '利空') { tg.className = 'er-tag bad'; tg.textContent = tw('利空'); }
      else if (x.tag === '中性') { tg.className = 'er-tag neu'; tg.textContent = tw('中性'); }
    }
  });
  // 同步分享浮层的标题时间戳提示（分享文字/图片直接从 items 取，已随 map 更新）
  if (S.shareContext === 'earnres1' && S.shareEarnItem) {
    const cur = bySym[(S.shareEarnItem.symbol || '').toUpperCase()];
    if (cur) S.shareEarnItem = cur;
  }
}

// 营收 / 净利：后端已统一成「美元」，这里转成中文习惯的 万亿/亿/万
function fmtRevenueUsd(usd) {
  if (usd == null || isNaN(usd)) return '—';
  const v = Number(usd);
  if (!v) return '—';
  // 英文界面用 B / M / T 单位（$19.3B），中文界面沿用 亿 / 万（繁体界面按需转繁）
  const en = (window.__lang || 'zh-CN') === 'en';
  if (Math.abs(v) >= 1e12) return (v / 1e12).toFixed(2) + (en ? 'T' : tw('万亿'));
  if (Math.abs(v) >= 1e8) return (v / 1e8).toFixed(1) + (en ? 'B' : tw('亿'));
  if (Math.abs(v) >= 1e4) return (v / 1e4).toFixed(1) + (en ? 'M' : tw('万'));
  return v.toFixed(0);
}

function fmtEps(v) {
  if (v == null || isNaN(v)) return '—';
  const n = Number(v);
  return (n > 0 ? '' : '') + n.toFixed(2);
}

// 超预期栏文案（卡片 / 分享文字 / 分享图共用，口径一致）：
//   有超预期幅度 → ±x.x%；未发布 → 待发布；
//   已发布但实际 EPS 未回填（时间窗兜底判定，如 Nasdaq 延迟回填）→ 待确认；
//   已发布且已确认、只是没有预期值 → 无预期。
function erSurpText(x) {
  if (x.surprisePct != null) return fmtPctSigned(x.surprisePct);
  if (!x.released) return t('earnres.wait');
  return x.epsPending ? t('earnres.tbc') : t('earnres.noest');
}

function fmtPctSigned(v, d = 1) {
  if (v == null || isNaN(v)) return '—';
  const n = Number(v);
  return (n > 0 ? '+' : '') + n.toFixed(d) + '%';
}

function renderEarnRes() {
  const list = $('#earnResList');
  const empty = $('#earnResEmpty');
  const stats = $('#earnResStats');
  const status = $('#earnResStatus');
  if (!list) return;
  const data = S.earnRes || {};
  const items = data.items || [];

  if (status) {
    const parts = [];
    if (data.asOf) parts.push(data.asOf);
    if (data.date) parts.push(data.date);
    status.textContent = parts.join(' · ');
  }

  // 汇总
  const released = items.filter(x => x.released);
  const beats = items.filter(x => x.released && x.beat);
  // 「不及预期」只统计真正有实际 EPS 且没超预期的；EPS 待确认的不算落空
  const misses = items.filter(x => x.released && !x.beat && !x.epsPending);
  if (stats) {
    stats.innerHTML = [
      `<span class="er-stat">${t('earnres.stat.total')} <b>${items.length}</b></span>`,
      `<span class="er-stat">${t('earnres.stat.released')} <b>${released.length}</b></span>`,
      `<span class="er-stat up">${t('earnres.stat.beat')} <b>${beats.length}</b></span>`,
      `<span class="er-stat down">${t('earnres.stat.miss')} <b>${misses.length}</b></span>`,
    ].join('');
  }

  // 按筛选
  const f = S.earnResFilter || 'released';
  let show = items;
  if (f === 'released') show = released;
  else if (f === 'beat') show = beats;
  else if (f === 'miss') show = misses;

  $$('.er-subtab').forEach(b => b.classList.toggle('active', b.dataset.er === f));

  if (!show.length) {
    list.innerHTML = '';
    if (empty) {
      empty.hidden = false;
      empty.textContent = items.length ? t('earnres.empty') : t('earnres.empty');
    }
    return;
  }
  if (empty) empty.hidden = true;

  list.innerHTML = show.map(x => {
    // 名称：英文界面优先英文名，中文/繁體界面优先中文名（繁體自动转繁）
    const cnN = tw(x.cnName || '');
    const enN = x.name || '';
    const cardName = (((window.__lang || 'zh-CN') === 'en') ? (enN || cnN) : (cnN || enN));
    const symRaw = (x.symbol || '').toUpperCase();
    const sym = tw(symRaw);

    // chips：今日/昨晚/明天 + 盘前/盘后
    const dayCls = x.dayLabel === '今日' ? 'today' : (x.dayLabel === '明天' ? 'tmrw' : 'yday');
    const timeCls = x.timeLabel === '盘后' ? 'post' : (x.timeLabel === '盘前' ? 'pre' : '');
    const chips = [
      `<span class="er-chip ${dayCls}">${optLabel(x.dayLabel)}</span>`,
      x.timeLabel ? `<span class="er-chip ${timeCls}">${optLabel(x.timeLabel)}</span>` : '',
    ].join('');

    // 超预期配色
    const sp = x.surprisePct;
    const spCls = (sp == null) ? '' : (sp > 0 ? 'up' : (sp < 0 ? 'down' : ''));
    const spColor = sp > 0 ? 'var(--up)' : (sp < 0 ? 'var(--down)' : 'var(--flat)');
    const spTxt = (sp == null)
      ? `<span class="v">${erSurpText(x)}</span>`
      : `<span class="v" style="color:${spColor}">${fmtPctSigned(sp)}</span>`;

    // 发布后涨跌（带时段标签：盘后 / 盘前 / 盘中）
    const rr = erReactHtml(x);
    const rTxt = rr.html;
    let tagCls = 'wait', tagTxt = t('earnres.wait');
    if (x.released) {
      if (x.tag === '利多') { tagCls = 'good'; tagTxt = t('earnres.tag.good', '利多'); }
      else if (x.tag === '利空') { tagCls = 'bad'; tagTxt = t('earnres.tag.bad', '利空'); }
      else if (x.tag === '中性') { tagCls = 'neu'; tagTxt = t('earnres.tag.neu', '中性'); }
      else { tagCls = 'neu'; tagTxt = t('earnres.tab.released'); }
    }

    // 营收环比 / 上季标注
    const qoq = x.revenueQoQ;
    const qoqTxt = (qoq == null) ? '—' : fmtPctSigned(qoq);
    const revStale = !!x.revenueStale;
    let revSub = '';
    if (revStale) {
      revSub = t('earnres.chip.lastq', '上季') + (x.revenuePeriod ? ' · ' + tw(x.revenuePeriod) : '');
    } else if (qoq != null) {
      revSub = t('earnres.chip.qoq', '环比') + ' ' + qoqTxt;
    }
    const revHtml = x.revenueRaw != null
      ? `<span class="v${revStale ? ' stale' : ''}">$${fmtRevenueUsd(x.revenueRaw)}<small>${revSub}</small></span>`
      : `<span class="v pending2">${t('earnres.pending')}</span>`;

    // 季度标签：日历给的 'Aug/2026' 已转成 '2026年8月'；净利一并附上
    const fq = fqLabel(x.fiscalQuarter);
    const fqLine = [
      fq ? t('earnres.chip.lastq2', '财季') + ' ' + fq : '',
      x.netIncomeRaw != null ? t('earnres.k.netincome', '净利') + ' $' + fmtRevenueUsd(x.netIncomeRaw) : '',
    ].filter(Boolean).join(' · ');

    return `<div class="er-card${x.released ? '' : ' pending'}" data-sym="${symRaw}" title="${symRaw} ${cardName}">
      <div class="er-left">
        <div class="er-sym-row">
          <span class="er-sym">${sym}</span>${chips}
        </div>
        <div class="er-name">${cardName}</div>
        ${fqLine ? `<div class="er-fq" title="${fqLine}">${fqLine}</div>` : ''}
      </div>
      <div class="er-mid">
        <div class="er-metric">
          <span class="k">${t('earnres.k.eps')}</span>
          <span class="v">${fmtEps(x.eps)}<small>/ ${fmtEps(x.epsForecast)}</small></span>
        </div>
        <div class="er-metric">
          <span class="k">${t('earnres.k.surprise')}</span>
          ${spTxt}
        </div>
        <div class="er-metric">
          <span class="k">${t('earnres.k.revenue')}</span>
          ${revHtml}
        </div>
      </div>
      <div class="er-right">
        <div class="er-right-metrics">
          <span class="er-react ${rr.cls}"${rr.title ? ` title="${rr.title}"` : ''}>${rTxt}</span>
          <span class="er-tag ${tagCls}">${tagTxt}</span>
        </div>
        <button class="er-share" data-share-sym="${symRaw}" title="${t('earnres.shareItem')}" aria-label="${t('earnres.shareItem')}">📤</button>
      </div>
    </div>`;
  }).join('');

  // 点击卡片 → 打开 K 线
  list.querySelectorAll('.er-card').forEach(card => {
    card.addEventListener('click', () => {
      const sym = card.dataset.sym;
      if (!sym) return;
      try { openKl('us' + sym); } catch (e) {}
    });
  });

  // 点击行内分享按钮 → 单独分享这一家的财报（阻止冒泡，避免同时打开 K 线）
  list.querySelectorAll('.er-share').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      e.preventDefault();
      shareEarnResItem(btn.dataset.shareSym);
    });
  });
}

/* ------------------------------------------------ 美股机构持仓 */
async function loadInstitutions(force = false) {
  const loading = $('#instLoading');
  const list = $('#instList');
  const empty = $('#instEmpty');
  const detail = $('#instDetail');
  const status = $('#instStatus');
  if (!S.institutions || force) {
    loading.hidden = false;
    empty.hidden = true;
    list.innerHTML = '';
    detail.hidden = true;
    try {
      const d = await api('/api/institutions');
      S.institutions = d.data || {};
    } catch (e) {
      try {
        const j = await fetchJSON('institutions.json');
        S.institutions = j || {};
      } catch (e2) {
        S.institutions = {};
      }
    }
    loading.hidden = true;
  }
  renderInstitutions();
  const meta = S.institutions || {};
  if (meta.quarter && meta.asOf) {
    status.textContent = `${tw(meta.quarter)} · ${meta.asOf} · ${t('inst.source', 'SEC 13F')}`;
  } else {
    status.textContent = '';
  }
}

function renderInstitutions() {
  const meta = S.institutions || {};
  const items = meta.institutions || [];
  const list = $('#instList');
  const empty = $('#instEmpty');
  const detail = $('#instDetail');
  list.hidden = false;
  detail.hidden = true;
  if (!items.length) {
    list.innerHTML = '';
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  list.innerHTML = items.map((it, i) => {
    const name = tw(it.cnName || it.name);
    const manager = tw(it.manager || '');
    const aum = it.aum || '—';
    const holdings = it.holdingsCount ? fmtNum(it.holdingsCount) : '—';
    const top = (it.topHoldings || []).slice(0, 5).map(h => h.ticker).filter(Boolean).join(' · ');
    return `<div class="institution-card" data-idx="${i}">
      <div class="ic-main">
        <div class="ic-header">
          <span class="ic-name">${escapeHtml(name)}</span>
          <span class="ic-tag">${escapeHtml(tw(it.style || ''))}</span>
        </div>
        <div class="ic-meta">
          <span>${escapeHtml(manager)}</span>
          <span class="ic-dot">·</span>
          <span>AUM ${escapeHtml(aum)}</span>
          <span class="ic-dot">·</span>
          <span>${t('inst.holdings', '持仓数')} ${holdings}</span>
        </div>
        <div class="ic-top">${escapeHtml(top || t('inst.noTop', '暂无前十大'))}</div>
      </div>
      <div class="ic-arrow">→</div>
    </div>`;
  }).join('');
  list.querySelectorAll('.institution-card').forEach(card => {
    card.onclick = () => openInstitutionDetail(Number(card.dataset.idx));
  });
}

function openInstitutionDetail(idx) {
  const meta = S.institutions || {};
  const items = meta.institutions || [];
  const it = items[idx];
  if (!it) return;
  S.curInstitution = it;
  $('#instList').hidden = true;
  const detail = $('#instDetail');
  detail.hidden = false;
  $('#idTitle').textContent = tw(it.cnName || it.name);
  $('#idQuarter').textContent = `${tw(meta.quarter || it.quarter || '')} · ${meta.asOf || ''}`;

  const sectors = it.sectors || {};
  const sectorEntries = Object.entries(sectors).sort((a, b) => b[1] - a[1]);
  const sectorHtml = sectorEntries.length
    ? `<div class="id-sectors">${sectorEntries.map(([k, v]) => `<span class="id-sector"><em>${escapeHtml(tw(k))}</em>${fmtSigned(v, 1)}%</span>`).join('')}</div>`
    : '';

  const topRows = (it.topHoldings || []).map((h, i) => {
    const changeCls = h.change > 0 ? 'up' : h.change < 0 ? 'dn' : 'ne';
    const changeText = h.change > 0 ? `+${h.change}%` : h.change < 0 ? `${h.change}%` : '—';
    const activityCls = (h.activity === '新进' ? 'new' : h.activity === '增持' ? 'add' : h.activity === '减持' ? 'reduce' : h.activity === '清仓' ? 'exit' : 'hold');
    const lp = logoPlaceholder(h.ticker);
    return `<tr>
      <td class="id-rank-cell"><img class="id-logo" src="${logoUrl(h.ticker)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${lp}'"><span class="id-rank">${i + 1}</span></td>
      <td><b>${escapeHtml(h.ticker)}</b><div class="id-sub">${escapeHtml(tw(h.name || ''))}</div></td>
      <td class="num">${escapeHtml(h.value || '')}</td>
      <td class="num">${h.weight != null ? h.weight + '%' : '—'}</td>
      <td class="num ${changeCls}">${changeText}</td>
      <td><span class="id-act ${activityCls}">${escapeHtml(tw(h.activity || '持有'))}</span></td>
    </tr>`;
  }).join('');

  const changes = it.changes || {};
  const changeHtml = ['new', 'add', 'reduce', 'exit'].map(k => {
    const arr = changes[k] || [];
    if (!arr.length) return '';
    const label = { new: t('inst.change.new', '新进'), add: t('inst.change.add', '增持'), reduce: t('inst.change.reduce', '减持'), exit: t('inst.change.exit', '清仓') }[k];
    const cls = { new: 'new', add: 'add', reduce: 'reduce', exit: 'exit' }[k];
    return `<div class="id-change-group ${cls}">
      <span class="id-change-label">${escapeHtml(label)}</span>
      <div class="id-change-tickers">${arr.map(t => `<span class="id-ticker">${escapeHtml(t)}</span>`).join('')}</div>
    </div>`;
  }).filter(Boolean).join('');

  $('#idBody').innerHTML = `
    <div class="id-summary">
      <div class="id-sum-item"><span>${t('inst.manager', '管理人')}</span><b>${escapeHtml(tw(it.manager || ''))}</b></div>
      <div class="id-sum-item"><span>${t('inst.style', '风格')}</span><b>${escapeHtml(tw(it.style || ''))}</b></div>
      <div class="id-sum-item"><span>${t('inst.aum', 'AUM')}</span><b>${escapeHtml(it.aum || '—')}</b></div>
      <div class="id-sum-item"><span>${t('inst.holdings', '持仓数')}</span><b>${it.holdingsCount ? fmtNum(it.holdingsCount) : '—'}</b></div>
      <div class="id-sum-item"><span>${t('inst.concentration', '前十集中度')}</span><b>${it.top10Concentration ? it.top10Concentration + '%' : '—'}</b></div>
    </div>
    ${sectorHtml}
    <div class="id-section-title">${t('inst.top10', '前十大持仓')}</div>
    <table class="id-table">
      <thead><tr><th>#</th><th>${t('inst.col.ticker', '标的')}</th><th>${t('inst.col.value', '市值')}</th><th>${t('inst.col.weight', '权重')}</th><th>${t('inst.col.change', '季度变化')}</th><th>${t('inst.col.activity', '操作')}</th></tr></thead>
      <tbody>${topRows}</tbody>
    </table>
    ${changeHtml ? `<div class="id-section-title">${t('inst.changes', '本季度调仓')}</div><div class="id-changes">${changeHtml}</div>` : ''}
    ${it.note ? `<div class="id-note">${escapeHtml(tw(it.note))}</div>` : ''}
    <div class="id-disclaimer">${escapeHtml(tw(meta.disclaimer || ''))}</div>
  `;
}

function showInstitutionList() {
  $('#instList').hidden = false;
  $('#instDetail').hidden = true;
  S.curInstitution = null;
}

async function loadEarnings() {
  $('#earningsLoading').hidden = false;
  $('#earningsEmpty').hidden = true;
  $('#earningsList').innerHTML = '';
  try {
    const hasB = await detectBackend();
    let earnings, reactions = {};
    if (hasB) {
      const [d, r] = await Promise.all([
        S.earnings ? Promise.resolve({ data: S.earnings }) : api('/api/us_earnings'),
        S.earningsReactions ? Promise.resolve({ data: S.earningsReactions })
                            : api('/api/us_earnings_reactions').catch(() => ({ data: {} })),
      ]);
      earnings = d.data || [];
      reactions = r.data || {};
    } else {
      const j = await fetchJSON('earnings.json');
      earnings = j.data || [];
      SNAP_TIME = SNAP_TIME || j.generatedAt || null;
      // 实时计算利多/利空：拉取已发布财报股票的实时行情
      const reported = earnings.filter(x => x.status === 'past' || x.status === 'today');
      const syms = [...new Set(reported.map(x => 'us' + String(x.symbol).toUpperCase()))];
      const qmap = {};
      if (syms.length) (await fetchQuotesClient(syms)).forEach(q => { qmap[q.code] = q; });
      reported.forEach(x => {
        const q = qmap['us' + String(x.symbol).toUpperCase()];
        const pct = q ? q.changePct : null;
        let tag = '中性';
        if (pct != null) { if (pct > 0.3) tag = '利多'; else if (pct < -0.3) tag = '利空'; }
        reactions[x.symbol] = { tag, reactionPct: pct };
      });
    }
    S.earnings = earnings;
    S.earningsReactions = reactions;
    S.earningsError = null;
  } catch (e) {
    S.earnings = S.earnings || [];
    S.earningsReactions = S.earningsReactions || {};
    S.earningsError = e.message || '加载失败';
  }
  $('#earningsLoading').hidden = true;
  renderEarnings();
  showPublicNote();
}

function openEarningsStock(symbol) {
  if (!symbol) return;
  const code = 'us' + String(symbol).toUpperCase();
  openKl(code);
}

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function selectEarningsDate(d) {
  if (!d || S.earningsDate === d) return;
  S.earningsDate = d;
  renderEarnings();
}

function renderEarnings() {
  const list = S.earnings || [];
  const err = S.earningsError;
  $('#earningsLoading').hidden = true;

  if (err) {
    $('#earningsEmpty').hidden = false;
    $('#earningsEmpty').textContent = '加载失败：' + err + '，请刷新重试';
    $('#earningsList').innerHTML = '';
    $('#earningsDateBar').innerHTML = '';
    return;
  }

  $('#earningsEmpty').hidden = list.length > 0;
  if (!list.length) {
    $('#earningsEmpty').textContent = t('earn.empty');
    $('#earningsList').innerHTML = '';
    $('#earningsDateBar').innerHTML = '';
    return;
  }

  // 按日期分组
  const groups = {};
  list.forEach(x => {
    const d = x.date || '—';
    (groups[d] = groups[d] || []).push(x);
  });

  const dayLabel = (d, status) => {
    if (status === 'today') return SL('今日', 'Today');
    const dt = new Date(d + 'T12:00:00');   // 用中午避免时区翻日歧义
    return weekLabel(dt.getDay());
  };

  const dateStatus = items => {
    if (items.some(x => x.status === 'today')) return 'today';
    if (items.some(x => x.status === 'upcoming')) return 'upcoming';
    return 'past';
  };

  const statusBadge = x => {
    if (x.status === 'today') return '<span class="ee-tag ee-today">' + SL('今日', 'Today') + '</span>';
    if (x.status === 'past') return '<span class="ee-tag ee-past">' + SL('已发布', 'Released') + '</span>';
    return '<span class="ee-tag ee-upcoming">' + SL('待发布', 'Upcoming') + '</span>';
  };

  const timeIcon = v => {
    if (v === 'time-pre-market') return '🌅 ' + SL('盘前', 'Pre-Mkt');
    if (v === 'time-after-hours') return '🌙 ' + SL('盘后', 'After-Hrs');
    return '⏰ ' + SL('时间未定', 'TBD');
  };

  // 解析市值字符串为数值，用于排序（支持 $1,234,567,890 / $2.5B / $1.2T 等形式）
  const parseCap = s => {
    if (!s) return -1;
    const m = String(s).replace(/[$,\s]/g, '').match(/^([\d.]+)([B|T|M]?)$/i);
    if (!m) return -1;
    const n = parseFloat(m[1]);
    const unit = (m[2] || '').toUpperCase();
    if (unit === 'T') return n * 1e12;
    if (unit === 'B') return n * 1e9;
    if (unit === 'M') return n * 1e6;
    return n; // 已是绝对值
  };

  // 已发布财报的市场反应标签（利多/利空/中性）
  const reactionTag = x => {
    if (x.status === 'upcoming') return '<span class="ee-react na">—</span>';
    const r = (S.earningsReactions || {})[x.symbol];
    if (!r) return '<span class="ee-react loading">…</span>';
    const cls = r.tag === '利多' ? 'bull' : r.tag === '利空' ? 'bear' : 'flat';
    const sgn = r.reactionPct > 0 ? '+' : '';
    return `<span class="ee-react ${cls}">${optLabel(r.tag)} ${sgn}${r.reactionPct}%</span>`;
  };

  const sectorBadge = x => {
    const s = optLabel(x.sector) || SL('其他', 'Other');
    return `<span class="ee-sector" title="${SL('行业', 'Sector')}：${s}">${s}</span>`;
  };

  const rows = x => `
    <tr>
      <td class="ee-sym">
        <a href="javascript:void(0)" class="ee-sym-link" onclick="openEarningsStock('${x.symbol || ''}')" title="查看 ${x.symbol || ''} 日线图">${x.symbol || '—'}</a>
        ${x.cnName ? `<div class="ee-cnname" title="${x.cnName}">${x.cnName}</div>` : ''}
      </td>
      <td class="ee-name">${tw(x.name || '—')}</td>
      <td class="ee-sector-cell">${sectorBadge(x)}</td>
      <td class="ee-quarter">${fqLabel(x.fiscalQuarter) || '—'}</td>
      <td class="ee-time">${timeIcon(x.time)}</td>
      <td class="ee-eps">${x.epsForecast || '—'}</td>
      <td class="ee-eps ly">${x.lastYearEPS || '—'}</td>
      <td class="ee-mktcap">${x.marketCap || '—'}</td>
      <td class="ee-status">${statusBadge(x)}</td>
      <td class="ee-react-cell">${reactionTag(x)}</td>
    </tr>`;

  // 同一天内排序：盘后 -> 盘前 -> 时间未定；同类再按市值从大到小
  const timeOrder = t => {
    if (t === 'time-after-hours') return 0;
    if (t === 'time-pre-market') return 1;
    return 2;
  };
  const sortedDates = Object.keys(groups).sort();
  sortedDates.forEach(d => {
    groups[d].sort((a, b) => {
      const ta = timeOrder(a.time), tb = timeOrder(b.time);
      if (ta !== tb) return ta - tb;
      return parseCap(b.marketCap) - parseCap(a.marketCap);
    });
  });

  // 默认选中今天：优先使用后端标记为 today 的日期，其次本地 today，最后第一个日期
  const today = todayStr();
  if (!S.earningsDate || !groups[S.earningsDate]) {
    const serverToday = sortedDates.find(d => groups[d].some(x => x.status === 'today'));
    S.earningsDate = serverToday || (sortedDates.includes(today) ? today : sortedDates[0]);
  }
  const sel = S.earningsDate;

  // 日期选择栏
  const dateBarHTML = sortedDates.map(d => {
    const items = groups[d];
    const status = dateStatus(items);
    const weekday = dayLabel(d, status);
    const mmdd = d.slice(5);
    const activeCls = d === sel ? 'active' : '';
    const todayCls = status === 'today' ? 'today' : '';
    const dotCls = status === 'today' ? 'today' : status === 'upcoming' ? 'upcoming' : 'past';
    return `<div class="earnings-date-card ${activeCls} ${todayCls}" onclick="selectEarningsDate('${d}')">
      <div class="weekday">${weekday}</div>
      <div class="date">${mmdd}</div>
      <div class="count">${items.length} 只</div>
      <span class="ee-date-dot ${dotCls}"></span>
    </div>`;
  }).join('');
  $('#earningsDateBar').innerHTML = dateBarHTML;

  // 选中日期的财报列表
  const items = groups[sel] || [];
  const status = dateStatus(items);
  const html = `
    <div class="ee-day">
      <div class="ee-day-head">
        <span class="ee-day-date">${sel}</span>
        <span class="ee-day-label">${dayLabel(sel, status)}</span>
        <span class="ee-day-count">${items.length}${SL(' 只', '')}</span>
      </div>
      <table class="ee-table">
        <thead><tr>
          <th>${SL('代码', 'Code')}</th><th>${SL('公司名称', 'Company')}</th><th>${SL('行业', 'Sector')}</th><th>${SL('财季', 'Fiscal Qtr')}</th><th>${SL('时间', 'Time')}</th>
          <th>${SL('预期 EPS', 'EPS est.')}</th><th>${SL('去年同期 EPS', 'Prior-yr EPS')}</th><th>${SL('市值', 'Mkt Cap')}</th><th>${SL('状态', 'Status')}</th><th>${SL('市场反应', 'Reaction')}</th>
        </tr></thead>
        <tbody>${items.map(rows).join('')}</tbody>
      </table>
    </div>`;
  $('#earningsList').innerHTML = html;
}

// ---------------- 财报分享 ----------------
function buildEarningsShareText() {
  const list = S.earnings || [];
  const groups = {};
  list.forEach(x => { const d = x.date || '—'; (groups[d] = groups[d] || []).push(x); });
  const sel = S.earningsDate;
  const items = groups[sel] || [];
  if (!items.length) return t('earn.share.empty');
  const timeLabel = v => v === 'time-pre-market' ? SL('盘前', 'Pre-Mkt')
    : v === 'time-after-hours' ? SL('盘后', 'After-Hrs') : SL('时间未定', 'TBD');
  const statusLabel = s => s === 'today' ? SL('今日', 'Today')
    : s === 'past' ? SL('已发布', 'Released') : SL('待发布', 'Upcoming');
  const lines = items.map(x => {
    // 英文界面只留英文名（Oracle）；中文界面保留「英文名(中文名)」并列写法
    const name = ((window.__lang || 'zh-CN') === 'en')
      ? dispName(x)
      : (x.cnName ? `${tw(x.name)}(${tw(x.cnName)})` : tw(x.name || ''));
    let line = `• ${x.symbol} ${name} | ${optLabel(x.sector) || SL('其他', 'Other')} | ${timeLabel(x.time)}`
      + ` | ${SL('预期EPS', 'EPS est.')} ${x.epsForecast || '—'}`
      + ` | ${SL('市值', 'Mkt cap')} ${x.marketCap || '—'} | ${statusLabel(x.status)}`;
    const r = (S.earningsReactions || {})[x.symbol];
    if (r && x.status !== 'upcoming') {
      const sgn = r.reactionPct > 0 ? '+' : '';
      line += ` | ${optLabel(r.tag)}${sgn}${r.reactionPct}%`;
    }
    return line;
  });
  const dt = new Date(sel + 'T12:00:00');
  const wk = weekLabel(dt.getDay());
  const head = `📊 ${SL('美股财报速递', 'US Earnings Flash')} · ${sel}${wk ? ' (' + wk + ')' : ''}`;
  return `${head}\n${SL('共 ' + items.length + ' 只', items.length + ' companies')}\n──────────────\n`
    + `${lines.join('\n')}\n──────────────\n${SL('数据来源：看盘软件 · 美股财报日历', 'Source: Market App · US Earnings Calendar')}`;
}

function toggleGlobalShare(e) {
  if (e) e.stopPropagation();
  const pop = $('#globalSharePop');
  if (!pop) return;
  const wasHidden = pop.hidden;
  pop.hidden = !wasHidden;
  if (wasHidden) {
    const title = $('#globalShareTitle');
    if (title) {
      let titleText = t('share.title');
      if (S.shareContext === 'kline') titleText = t('share.title.kl');
      else if (S.shareContext === 'news') titleText = t('share.title.news');
      else if (S.shareContext === 'earnres1') titleText = t('share.title.earnres1');
      else if (S.shareContext === 'earnres') titleText = t('share.title.earnres');
      else if (S.view === 'earnings') titleText = SL('分享美股财报', 'Share US Earnings');
      else if (S.view === 'commodity') titleText = t('share.title.commodity');
      else if (S.view === 'xnews') titleText = t('share.title.xnews');
      title.textContent = titleText;
    }
    switchShareMode(S.shareMode || 'text');
  } else {
    // 关闭分享浮层后，把 K 线上下文恢复为页面上下文
    if (S.shareContext === 'kline') S.shareContext = 'page';
  }
}

function closeGlobalShare() {
  const pop = $('#globalSharePop');
  if (pop) pop.hidden = true;
  if (S.shareContext === 'kline' || S.shareContext === 'news'
      || S.shareContext === 'earnres' || S.shareContext === 'earnres1') {
    S.shareContext = 'page';
    S.shareNews = null;
    S.shareEarnItem = null;
  }
}

function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) { /* 忽略，走降级方案 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch (err) {
    return false;
  }
}

function showShareToast(msg) {
  let t = $('#shareToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'shareToast';
    t.className = 'share-toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2400);
}

// 生成 Twitter/X 精简分享文本（避免触发 X.com 的 HTTP 431）
// - 不带 emoji 装饰（Twitter 字符预算紧）
// - 摘要截断到 80 字符
// - 总长 ≤ 270 字符（X.com 短文上限，留余量给可能的 t.co 缩短）
// - 链接用公网短链（无 emoji 前缀），如无则用本地链接
function buildTwitterText(text, url, news) {
  const MAX = 270;
  // 1. 优先用单条新闻的精简版
  if (news && (news.title || news.summary)) {
    const title = String(news.title || '').trim();
    let summary = String(news.summary || '').replace(/^【[^】]+】/, '').trim();
    if (summary.length > 80) summary = summary.slice(0, 78) + '…';
    const time = (news.time || '').slice(5, 16);
    const source = news.source || '';
    const meta = [time, source].filter(Boolean).join(' · ');
    const link = (typeof PUBLIC_SHARE_URL === 'string' && PUBLIC_SHARE_URL)
      ? `${PUBLIC_SHARE_URL.replace(/\/$/, '')}#news`
      : (url || '');
    let txt = title;
    if (summary && summary !== title) txt += `\n${summary}`;
    if (meta) txt += `\n${meta}`;
    if (link) txt += `\n${link}`;
    if (txt.length > MAX) {
      // 再压缩摘要
      const reserve = txt.length - summary.length + 1;
      const maxSummary = Math.max(20, MAX - reserve);
      summary = summary.slice(0, maxSummary) + '…';
      txt = title;
      if (summary) txt += `\n${summary}`;
      if (meta) txt += `\n${meta}`;
      if (link) txt += `\n${link}`;
      // 仍然超长则截断标题
      if (txt.length > MAX) {
        txt = title.slice(0, MAX - (txt.length - title.length) - 1) + '…' + txt.slice(title.length);
      }
    }
    return txt;
  }
  // 2. 通用版本：去掉 emoji 装饰 + 简单截断
  let txt = String(text || '').replace(/^[📈📊📰🇺🇸🇨🇳🔥]+\s*/g, '').trim();
  if (txt.length > MAX) txt = txt.slice(0, MAX - 1) + '…';
  return txt;
}

function shareTo(platform) {
  const isKline = S.shareContext === 'kline';
  const isNews = S.shareContext === 'news';
  const isEarnRes = S.shareContext === 'earnres';
  const isEarnRes1 = S.shareContext === 'earnres1';
  const isEarn = !isKline && !isNews && !isEarnRes && !isEarnRes1 && S.view === 'earnings';
  // 大宗商品 tab：没自己的 shareContext，直接按当前视图判定（与 earnings 同一套做法）
  const isCommodity = !isKline && !isNews && !isEarnRes && !isEarnRes1 && S.view === 'commodity';
  const isXnews = !isKline && !isNews && !isEarnRes && !isEarnRes1 && S.view === 'xnews';
  let text, shareTitle;
  if (isKline) { text = buildKlShareText(); shareTitle = SL('美股 K 线分享', 'US K-Line Share'); }
  else if (isNews) { text = buildNewsShareText(); shareTitle = SL('市场消息分享', 'Market News Share'); }
  else if (isEarnRes1) { text = buildEarnResItemText(); shareTitle = SL('美股财报结果', 'US Earnings Results'); }
  else if (isEarnRes) { text = buildEarnResShareText(); shareTitle = SL('美股财报结果', 'US Earnings Results'); }
  else if (isEarn) { text = buildEarningsShareText(); shareTitle = SL('美股财报速递', 'US Earnings Flash'); }
  else if (isCommodity) { text = buildCommodityShareText(); shareTitle = SL('大宗商品期货分享', 'Commodity Futures Share'); }
  else if (isXnews) { text = buildXnewsShareText(); shareTitle = SL('X 美股消息分享', 'X US-Stock Feed Share'); }
  else { text = buildSiteShareText(); shareTitle = t('app.name'); }
  const url = buildShareLink();
  const enc = s => encodeURIComponent(s);
  // 微信 / 小程序 / 抖音：浏览器无法直接拉起，复制内容后手动粘贴
  if (platform === 'wechat' || platform === 'miniapp' || platform === 'douyin') {
    const ok = copyToClipboard(text);
    closeGlobalShare();
    const tip = platform === 'wechat' ? SL('已复制内容，去微信粘贴即可', 'Copied — paste it in WeChat')
      : platform === 'miniapp' ? SL('已复制，请在微信中打开小程序后粘贴', 'Copied — open the Mini Program in WeChat and paste')
      : SL('已复制内容，去抖音粘贴即可', 'Copied — paste it in Douyin');
    showShareToast(ok ? tip : SL('复制失败，请手动选择内容复制', 'Copy failed — please select the text manually'));
    return;
  }
  let target = null;
  if (platform === 'telegram') {
    target = `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`;
  } else if (platform === 'twitter') {
    // X（原 Twitter）：intent/post URL 长度受浏览器和 X.com 限制，超过约 4KB 会返回 HTTP 431。
    // 这里生成精简版（无 emoji 装饰 + 短摘要 + 总长 ≤ 270 字符 + 仅本地短链接），
    // 避免触发 X.com 的 431 Request Header Fields Too Large。
    const twText = isEarnRes1
      ? buildTwitterEarnResItemText(url)
      : (isEarnRes ? buildTwitterEarnResText(url)
        : (isXnews ? buildTwitterXnewsText(url)
          : (isCommodity ? buildTwitterCommodityText(url)
          : buildTwitterText(text, url, isNews ? S.shareNews : null))));
    target = `https://x.com/intent/post?text=${enc(twText)}`;
  } else if (platform === 'qq') {
    target = `https://connect.qq.com/widget/shareqq/index.html?url=${enc(url)}&title=${enc(shareTitle)}&summary=${enc(text)}`;
  }
  if (target) {
    window.open(target, '_blank', 'noopener');
    closeGlobalShare();
  }
}

// ---------------- 财报结果：分享 ----------------
// 当前面板可见的条目（与筛选子 tab 一致，所见即所分享）
function currentEarnResItems() {
  const data = S.earnRes || {};
  const items = data.items || [];
  const f = S.earnResFilter || 'released';
  if (f === 'released') return items.filter(x => x.released);
  if (f === 'beat') return items.filter(x => x.released && x.beat);
  if (f === 'miss') return items.filter(x => x.released && !x.beat);
  return items;
}

// 点击「分享」：切到财报结果上下文，再打开通用分享浮层
function shareEarnRes(e) {
  if (e) e.stopPropagation();
  if (!currentEarnResItems().length) {
    showShareToast(t('earnres.empty'));
    return;
  }
  S.shareContext = 'earnres';
  const pop = $('#globalSharePop');
  if (pop && !pop.hidden) { toggleGlobalShare(); }   // 先关掉再打开，确保按 earnres 上下文刷新
  toggleGlobalShare();
}

function buildEarnResShareText() {
  const data = S.earnRes || {};
  const items = currentEarnResItems();
  const released = items.filter(x => x.released);
  const beats = released.filter(x => x.beat);
  const misses = released.filter(x => !x.beat && !x.epsPending);
  const dateTxt = (data.date || '').replace(/-/g, '.');
  const head = `📑 ${SL('美股财报结果', 'US Earnings Results')} · ${dateTxt}`;
  const sub = `${t('earnres.tab.released')} ${released.length}${SL(' 只', '')} · `
    + `${t('earnres.tab.beat')} ${beats.length} / ${t('earnres.tab.miss')} ${misses.length}`;
  const lines = items.slice(0, 14).map(x => {
    const nm = dispName(x);
    const eps = (x.eps != null ? fmtEps(x.eps) : '—') + '/' + (x.epsForecast != null ? fmtEps(x.epsForecast) : '—');
    const surp = erSurpText(x);
    const rev = x.revenueRaw != null ? '$' + fmtRevenueUsd(x.revenueRaw) : t('earnres.pending');
    const react = x.reactionPct != null ? ' ' + erReactText(x, 2) : '';
    return `${x.symbol} ${nm} · ${optLabel(x.timeLabel)} · EPS ${eps} (${surp}) · ${rev}${react}`;
  });
  const more = items.length > 14 ? '\n' + SL('…另有 ' + (items.length - 14) + ' 只', '…' + (items.length - 14) + ' more') : '';
  return `${head}\n${sub}\n──────────────\n${lines.join('\n')}${more}\n──────────────\n`
    + SL('数据来源：看盘软件 · 财报结果', 'Source: Market App · Earnings Results');
}

// X（Twitter）精简版：只放市值最大的几只，总长受 270 字符限制
function buildTwitterEarnResText(url) {
  const MAX = 270;
  const data = S.earnRes || {};
  const items = currentEarnResItems();
  const released = items.filter(x => x.released);
  const link = (typeof PUBLIC_SHARE_URL === 'string' && PUBLIC_SHARE_URL)
    ? `${PUBLIC_SHARE_URL.replace(/\/$/, '')}#earnres`
    : (url || '');
  const head = `📑 ${SL('美股财报结果', 'US Earnings Results')} ${(data.date || '').replace(/-/g, '.')}`;
  const sub = SL(`已发布 ${released.length} 只 · 超预期 ${released.filter(x => x.beat).length}`,
                 `Released ${released.length} · Beat ${released.filter(x => x.beat).length}`);
  let t = `${head}\n${sub}`;
  const lines = [];
  for (const x of items.slice(0, 4)) {
    const surp = x.surprisePct != null ? fmtPctSigned(x.surprisePct) : '';
    const react = x.reactionPct != null ? ' ' + erReactText(x, 1) : '';
    lines.push(`${x.symbol} ${surp}${react}`);
  }
  if (lines.length) t += '\n' + lines.join(' · ');
  if (link) t += '\n' + link;
  if (t.length > MAX) {
    t = `${head} · ${SL('已发布 ' + released.length + ' 只', 'Released ' + released.length)}`
      + (link ? '\n' + link : '');
  }
  return t;
}

// ---- 行内「分享这条」：单家公司 ----
function shareEarnResItem(sym) {
  const items = (S.earnRes || {}).items || [];
  const key = String(sym || '').toUpperCase();
  const it = items.find(x => String(x.symbol || '').toUpperCase() === key);
  if (!it) { showShareToast(t('earnres.empty')); return; }
  S.shareEarnItem = it;
  S.shareContext = 'earnres1';
  const pop = $('#globalSharePop');
  if (pop && !pop.hidden) toggleGlobalShare();   // 先关掉再打开，确保按新上下文刷新
  toggleGlobalShare();
}

// 单条财报的指标行（文字/图片共用，避免两处口径不一致）
function earnResItemRows(x) {
  if (!x) return [];
  const sp = x.surprisePct;
  const surp = erSurpText(x);
  let revV = t('earnres.pending'), revSub = '';
  if (x.revenueRaw != null) {
    revV = '$' + fmtRevenueUsd(x.revenueRaw);
    if (x.revenueStale) revSub = t('earnres.chip.lastq') + (x.revenuePeriod ? ' · ' + tw(x.revenuePeriod) : '');
    else if (x.revenueQoQ != null) revSub = t('earnres.chip.qoq', '环比') + fmtPctSigned(x.revenueQoQ);
  }
  return [
    { k: t('earnres.k.epsAct', 'EPS 实际'), v: fmtEps(x.eps), color: 'main' },
    { k: t('earnres.k.epsEst', 'EPS 预期'), v: fmtEps(x.epsForecast), color: 'sub' },
    { k: t('earnres.k.surprise'), v: surp, color: sp == null ? 'sub' : (sp > 0 ? 'up' : (sp < 0 ? 'down' : 'sub')) },
    { k: t('earnres.k.revenue'), v: revV, color: x.revenueRaw == null ? 'sub' : (x.revenueStale ? 'sub' : 'main'), sub: revSub },
    { k: t('earnres.k.netincome', '净利润'), v: x.netIncomeRaw != null ? '$' + fmtRevenueUsd(x.netIncomeRaw) : '—', color: 'main' },
    { k: t('earnres.chip.lastq2', '财季'), v: fqLabel(x.fiscalQuarter) || '—', color: 'sub' },
  ];
}

function buildEarnResItemText() {
  const x = S.shareEarnItem;
  if (!x) return buildEarnResShareText();
  const data = S.earnRes || {};
  const nm = dispName(x);
  const head = `📊 ${x.symbol} ${nm} · ${SL('财报结果', 'Earnings Results')}`;
  const meta = [ (data.date || '').replace(/-/g, '.'), optLabel(x.dayLabel), optLabel(x.timeLabel) ]
    .filter(Boolean).join(' · ');
  const rows = earnResItemRows(x);
  const line = r => `${r.k}${SL('：', ': ')}${r.v}${r.sub ? SL('（', ' (') + r.sub + SL('）', ')') : ''}`;
  const react = x.reactionPct != null
    ? `${SL('发布后', 'Post-release')} ${erReactText(x, 2)}${x.tag ? ' · ' + optLabel(x.tag) : ''}`
    : '';
  return [head, meta, '──────────────',
    line(rows[0]), line(rows[1]), line(rows[2]),
    line(rows[3]), line(rows[4]), line(rows[5]),
    react, '──────────────',
    SL('数据来源：看盘软件 · 财报结果', 'Source: Market App · Earnings Results')].filter(Boolean).join('\n');
}

function buildTwitterEarnResItemText(url) {
  const MAX = 270;
  const x = S.shareEarnItem;
  if (!x) return buildTwitterEarnResText(url);
  const link = (typeof PUBLIC_SHARE_URL === 'string' && PUBLIC_SHARE_URL)
    ? `${PUBLIC_SHARE_URL.replace(/\/$/, '')}#earnres`
    : (url || '');
  const sp = x.surprisePct != null ? fmtPctSigned(x.surprisePct) : '';
  let txt = `📊 ${x.symbol} ${dispName(x)} ${SL('财报', 'earnings')}`
    + `\nEPS ${fmtEps(x.eps)}/${fmtEps(x.epsForecast)}${sp ? SL('（', ' (') + sp + SL('）', ')') : ''}`
    + (x.revenueRaw != null ? ` · ${SL('营收', 'Revenue')} $${fmtRevenueUsd(x.revenueRaw)}` : '')
    + (x.reactionPct != null ? `\n${SL('发布后', 'Post-release')} ${erReactText(x, 2)}` : '');
  if (link) txt += '\n' + link;
  if (txt.length > MAX) {
    txt = `📊 ${x.symbol} ${SL('财报', 'earnings')} EPS ${fmtEps(x.eps)}/${fmtEps(x.epsForecast)}`
      + (x.reactionPct != null ? ` · ${erReactText(x, 1)}` : '')
      + (link ? '\n' + link : '');
  }
  return txt;
}

// ---------------- 图片 / 链接分享 ----------------
function sortEarningsItems(items) {
  const parseCap = s => {
    if (!s) return -1;
    const m = String(s).replace(/[$,\s]/g, '').match(/^([\d.]+)([B|T|M]?)$/i);
    if (!m) return -1;
    const n = parseFloat(m[1]);
    const unit = (m[2] || '').toUpperCase();
    if (unit === 'T') return n * 1e12;
    if (unit === 'B') return n * 1e9;
    if (unit === 'M') return n * 1e6;
    return n;
  };
  const timeOrder = t => t === 'time-after-hours' ? 0 : t === 'time-pre-market' ? 1 : 2;
  return [...items].sort((a, b) => {
    const ta = timeOrder(a.time), tb = timeOrder(b.time);
    if (ta !== tb) return ta - tb;
    return parseCap(b.marketCap) - parseCap(a.marketCap);
  });
}

function switchShareMode(mode) {
  S.shareMode = mode;
  $$('.share-tab').forEach(el => el.classList.toggle('active', el.dataset.mode === mode));
  $$('.share-panel').forEach(el => {
    const targetId = 'share' + mode.charAt(0).toUpperCase() + mode.slice(1) + 'Panel';
    el.classList.toggle('active', el.id === targetId);
  });
  if (mode === 'image') generateShareImage();
  if (mode === 'link') {
    const input = $('#shareLinkInput');
    if (input) input.value = buildShareLink();
  }
}

function buildShareLink() {
  // 若当前已通过公网域名访问，始终优先使用当前真实网址；仅本地 127.0.0.1 时才回退到 PUBLIC_SHARE_URL
  const curBase = (location.origin + location.pathname).replace(/\/$/, '');
  const base = (!isLocalShareUrl(curBase) ? curBase : (PUBLIC_SHARE_URL || curBase)).replace(/\/$/, '');
  if (S.shareContext === 'kline') {
    const hash = (location.hash || '').replace(/^#/, '');
    return hash ? `${base}#${hash}` : base;
  }
  if (S.shareContext === 'news' || S.view === 'wire24') return `${base}#wire24`;
  if (S.shareContext === 'earnres' || S.shareContext === 'earnres1') return `${base}#earnres`;
  if (S.view === 'earnings') return `${base}#earnings&date=${S.earningsDate || ''}`;
  if (S.view === 'commodity') return `${base}#commodity`;
  if (S.view === 'xnews') return `${base}#xnews`;
  if (S.view === 'signals') return `${base}#signals`;
  if (S.view === 'calendar') return `${base}#calendar`;
  if (S.view === 'institutions') return `${base}#institutions`;
  return base;
}

function isLocalShareUrl(url) {
  try {
    const u = new URL(url, location.href);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  } catch (e) { return false; }
}

function shareLinkText() {
  const link = buildShareLink();
  if (!PUBLIC_SHARE_URL && isLocalShareUrl(link)) {
    return SL('（当前为本地预览地址，微信/QQ/微博等外部应用无法打开；部署公网域名后链接可正常点击）',
      '(Local preview link — WeChat / QQ / Weibo cannot open it; it works once deployed to a public domain)');
  }
  return `👉 ${link}`;
}

function generateShareImage() {
  const preview = $('#shareImagePreview');
  const run = () => {
    if (S.shareContext === 'kline') return generateKlShareImage();
    if (S.shareContext === 'news') return generateNewsShareImage();
    if (S.shareContext === 'earnres1') return generateEarnResItemShareImage();
    if (S.shareContext === 'earnres') return generateEarnResShareImage();
    if (S.view === 'commodity') return generateCommodityShareImage();
    if (S.view === 'xnews') return generateXnewsShareImage();
    if (S.view !== 'earnings') return generateSiteShareImage();
    return generateEarningsShareImage();
  };
  const onError = err => {
    console.error('generateShareImage error:', err);
    S.shareCanvas = null;
    if (preview) preview.innerHTML = '<div class="share-img-loading" style="color:#ef4444">' + SL('生成失败：', 'Generation failed: ') + (err && err.message ? err.message : SL('未知错误', 'Unknown error')) + '</div>';
  };
  try {
    Promise.resolve(run()).catch(onError);
  } catch (err) {
    onError(err);
  }
}

// 分享图素材安全加载：出错或超时都返回 null，绝不悬挂
function loadShareImg(src, timeoutMs = 3000) {
  return new Promise(resolve => {
    let done = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const finish = ok => { if (done) return; done = true; resolve(ok ? img : null); };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    setTimeout(() => finish(false), timeoutMs);
    img.src = src;
  });
}

// ---------------- 财报页分享图 ----------------
async function generateEarningsShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const list = S.earnings || [];
  const groups = {};
  list.forEach(x => { const d = x.date || '—'; (groups[d] = groups[d] || []).push(x); });
  const sel = S.earningsDate;
  let items = sortEarningsItems(groups[sel] || []);
  if (!items.length) {
    preview.innerHTML = '<div class="share-img-empty">' + SL('当前日期暂无财报数据', 'No earnings data for this date') + '</div>';
    S.shareCanvas = null;
    return;
  }
  // 显示当天全部财报，不再截断（用户要求图片包含全部内容）

  const W = 900, pad = 40, headerH = 160, infoH = 86, rowH = 52, gap = 6, footerH = 60;
  const H = headerH + infoH + items.length * (rowH + gap) + gap + footerH;
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';

  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));   // 文案按当前语言自动翻译（英文界面出英文图）
  ctx.scale(2, 2);

  // ========== 华尔街财经研报底图 + 黑金报头 ==========
  drawWsPaperBg(ctx, W, H, headerH, 'WALL STREET EARNINGS CALENDAR');

  // 头像参数
  const avatarSize = 72;
  const avatarX = pad;
  const avatarY = (headerH - avatarSize) / 2;
  const ringW = 5;

  // 标题区
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${fontStack}`;
  ctx.fillText('美股财报速递', avatarX + avatarSize + 26, avatarY + 34);
  ctx.font = `15px ${fontStack}`;
  ctx.globalAlpha = 0.78;
  ctx.fillText('By 財報小動作  ·  看盘软件', avatarX + avatarSize + 26, avatarY + 62);
  ctx.globalAlpha = 1;

  // 右上角装饰徽章
  const badgeW = 118, badgeH = 34, badgeX = W - pad - badgeW, badgeY = avatarY + 19;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NASDAQ DATA', badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // ========== 日期信息区 ==========
  let y = headerH + 28;
  const dt = new Date(sel + 'T12:00:00');
  const wk = weekLabel(dt.getDay());

  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 26px ${fontStack}`;
  ctx.fillText(`${sel.replace(/-/g, '.')}`, pad, y);

  ctx.fillStyle = '#64748b';
  ctx.font = `16px ${fontStack}`;
  ctx.fillText(`  ·  ${wk}  ·  共 ${items.length} 只美股财报`, pad + 132, y);

  // 统计徽章：盘后 / 盘前 / 待定
  const counts = { after: 0, pre: 0, other: 0 };
  items.forEach(x => {
    if (x.time === 'time-after-hours') counts.after++;
    else if (x.time === 'time-pre-market') counts.pre++;
    else counts.other++;
  });
  const badges = [
    { t: `盘后 ${counts.after}`, c: '#f97316', bg: 'rgba(249,115,22,0.10)' },
    { t: `盘前 ${counts.pre}`, c: '#3b82f6', bg: 'rgba(59,130,246,0.10)' },
    { t: `待定 ${counts.other}`, c: '#94a3b8', bg: 'rgba(148,163,184,0.10)' }
  ];
  let bx = W - pad;
  for (let i = badges.length - 1; i >= 0; i--) {
    const b = badges[i];
    ctx.font = `bold 12px ${fontStack}`;
    const tw = ctx.measureText(b.t).width + 24;
    bx -= tw;
    ctx.fillStyle = b.bg;
    roundRect(ctx, bx, y - 19, tw, 26, 13);
    ctx.fill();
    ctx.fillStyle = b.c;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.t, bx + tw / 2, y - 6);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    bx -= 8;
  }
  y += 38;

  // 分隔线
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  y += 26;

  // ========== 股票列表 ==========
  const timeMeta = t => {
    if (t === 'time-pre-market') return { label: '盘前', color: '#3b82f6', bg: 'rgba(59,130,246,0.10)' };
    if (t === 'time-after-hours') return { label: '盘后', color: '#f97316', bg: 'rgba(249,115,22,0.10)' };
    return { label: '待定', color: '#64748b', bg: 'rgba(100,116,139,0.10)' };
  };

  items.forEach((x, idx) => {
    const meta = timeMeta(x.time);
    const cardY = y;

    // 卡片背景（交替色 + 圆角）
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    roundRect(ctx, pad, cardY, W - pad * 2, rowH, 12);
    ctx.fill();

    // 左侧色条
    ctx.fillStyle = meta.color;
    roundRect(ctx, pad, cardY + 16, 4, rowH - 32, 2);
    ctx.fill();

    // Symbol
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 17px ${fontStack}`;
    ctx.fillText(x.symbol || '—', pad + 18, cardY + 28);

    // 公司名称（英文界面优先英文名；中文界面中文名，繁体界面自动转繁）
    ctx.fillStyle = '#334155';
    ctx.font = `15px ${fontStack}`;
    const name = dispName(x) || '—';
    const maxNameW = 340;
    const nameW = ctx.measureText(name).width;
    if (nameW > maxNameW) {
      let cut = name;
      while (cut.length > 2 && ctx.measureText(cut + '…').width > maxNameW) cut = cut.slice(0, -1);
      ctx.fillText(cut + '…', pad + 18, cardY + 50);
    } else {
      ctx.fillText(name, pad + 18, cardY + 50);
    }

    // 行业标签
    const sector = x.sector || '其他';
    ctx.font = `12px ${fontStack}`;
    const secW = ctx.measureText(sector).width + 18;
    const secX = pad + 380;
    ctx.fillStyle = '#f1f5f9';
    roundRect(ctx, secX, cardY + 19, secW, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sector, secX + secW / 2, cardY + 31);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // 时间标签
    const timeW = 54;
    const timeX = secX + secW + 14;
    ctx.fillStyle = meta.bg;
    roundRect(ctx, timeX, cardY + 19, timeW, 24, 12);
    ctx.fill();
    ctx.fillStyle = meta.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.label, timeX + timeW / 2, cardY + 31);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // 市值
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 15px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(x.marketCap || '—', W - pad - 16, cardY + 39);
    ctx.textAlign = 'left';

    // "市值"小字
    ctx.fillStyle = '#94a3b8';
    ctx.font = `11px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText('市值', W - pad - 16, cardY + 22);
    ctx.textAlign = 'left';

    y += rowH + gap;
  });

  y += 8;

  // ========== 底部 ==========
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pad, H - footerH + 12, W - pad * 2, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText('数据来自 Nasdaq · 仅供参考，不构成投资建议', pad, H - 22);
  ctx.textAlign = 'right';
  ctx.fillText('http://127.0.0.1:8765', W - pad, H - 22);
  ctx.textAlign = 'left';

  function finalize() {
    canvas.style.width = '100%';
    canvas.style.maxWidth = '380px';
    canvas.style.borderRadius = '16px';
    canvas.style.boxShadow = '0 8px 30px rgba(15,23,42,.18)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  }

  // ========== 加载头像并覆盖绘制（超时兜底，避免偶发卡住不出图） ==========
  loadShareImg('/avatar-share.jpg', 3000).then(img => {
    // 白色圆环
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    if (img) {
      // 头像裁剪圆
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    } else {
      // 加载失败/超时：绘制占位头像
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 28px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('财', avatarX + avatarSize / 2, avatarY + avatarSize / 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }
    finalize();
  });
}

// ---------------- 财报结果：分享图 ----------------
async function generateEarnResShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const data = S.earnRes || {};
  const all = currentEarnResItems();
  if (!all.length) {
    preview.innerHTML = '<div class="share-img-empty">' + t('earnres.empty') + '</div>';
    S.shareCanvas = null;
    return;
  }

  const MAXROWS = 22;                       // 图片高度上限，避免长到没法看
  const items = all.slice(0, MAXROWS);
  const hidden = all.length - items.length;
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  // 红涨绿跌（国内惯例）
  const UP = '#e53935', DOWN = '#17a34a', FLAT = '#6b7280';

  const W = 980, pad = 40, headerH = 160, infoH = 108;
  const rowH = 66, gap = 8, footerH = 64;
  const moreH = hidden > 0 ? 36 : 0;
  const H = headerH + infoH + items.length * (rowH + gap) + moreH + gap + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));   // 文案按当前语言自动翻译（英文界面出英文图）
  ctx.scale(2, 2);

  // ========== 华尔街财经研报底图 + 黑金报头 ==========
  drawWsPaperBg(ctx, W, H, headerH, 'WALL STREET EARNINGS REPORT');

  const avatarSize = 72;
  const avatarX = pad;
  const avatarY = (headerH - avatarSize) / 2;
  const ringW = 5;

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${fontStack}`;
  ctx.fillText('美股财报结果', avatarX + avatarSize + 26, avatarY + 34);
  ctx.font = `15px ${fontStack}`;
  ctx.globalAlpha = 0.78;
  ctx.fillText('By 財報小動作  ·  看盘软件', avatarX + avatarSize + 26, avatarY + 62);
  ctx.globalAlpha = 1;

  const badgeW = 152, badgeH = 34, badgeX = W - pad - badgeW, badgeY = avatarY + 19;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EPS · REVENUE', badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // ========== 信息区 ==========
  let y = headerH + 30;
  const released = all.filter(x => x.released);
  const beats = released.filter(x => x.beat).length;
  const misses = released.length - beats;

  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 27px ${fontStack}`;
  const dateTxt = (data.date || '').replace(/-/g, '.');
  ctx.fillText(dateTxt, pad, y);

  ctx.fillStyle = '#64748b';
  ctx.font = `16px ${fontStack}`;
  ctx.fillText(`  ·  ${t('earnres.stat.released')} ${released.length}`, pad + 168, y);

  const badges = [
    { t: `${t('earnres.tab.beat')} ${beats}`, c: UP, bg: 'rgba(229,57,53,0.10)' },
    { t: `${t('earnres.tab.miss')} ${misses}`, c: DOWN, bg: 'rgba(23,163,74,0.10)' },
  ];
  let bx = W - pad;
  for (let i = badges.length - 1; i >= 0; i--) {
    const b = badges[i];
    ctx.font = `bold 12px ${fontStack}`;
    const bw = ctx.measureText(b.t).width + 26;
    bx -= bw;
    ctx.fillStyle = b.bg;
    roundRect(ctx, bx, y - 19, bw, 26, 13);
    ctx.fill();
    ctx.fillStyle = b.c;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.t, bx + bw / 2, y - 6);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    bx -= 10;
  }
  y += 24;

  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText(t('earnres.sortnote', '排序：市值从大到小 · 盘后 → 盘前'), pad, y);
  y += 18;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  y += 22;

  // ========== 列表 ==========
  const timeChip = lab => {
    if (lab === '盘后') return { t: t('earnres.chip.after', '盘后'), c: '#f97316', bg: 'rgba(249,115,22,0.12)' };
    if (lab === '盘前') return { t: t('earnres.chip.pre', '盘前'), c: '#3b82f6', bg: 'rgba(59,130,246,0.12)' };
    return { t: t('earnres.chip.tbd', '时间未定'), c: '#64748b', bg: 'rgba(100,116,139,0.12)' };
  };
  const C2 = 400, C3 = 548, C4 = 678, C5 = W - pad - 16;

  items.forEach((x, idx) => {
    const cardY = y;
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    roundRect(ctx, pad, cardY, W - pad * 2, rowH, 12);
    ctx.fill();

    // 涨跌色条（红涨绿跌）
    const rp = x.reactionPct;
    const rColor = rp == null ? FLAT : (rp > 0.1 ? UP : (rp < -0.1 ? DOWN : FLAT));
    ctx.fillStyle = rColor;
    roundRect(ctx, pad, cardY + 17, 4, rowH - 34, 2);
    ctx.fill();

    // 代码
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 19px ${fontStack}`;
    const symTxt = String(x.symbol || '—');
    ctx.fillText(symTxt, pad + 18, cardY + 29);
    let cx = pad + 18 + ctx.measureText(symTxt).width + 10;

    // 芯片：盘后/盘前 · 今日/昨晚 · 利多/利空
    const chips = [timeChip(x.timeLabel)];
    if (x.dayLabel) {
      const isToday = x.dayLabel === '今日';
      chips.push({
        t: isToday ? t('earnres.chip.today', '今日') : t('earnres.chip.yday', '昨晚'),
        c: isToday ? '#7c3aed' : '#94a3b8',
        bg: isToday ? 'rgba(124,58,237,0.12)' : 'rgba(148,163,184,0.16)',
      });
    }
    if (x.released && x.tag) {
      const good = x.tag === '利多', bad = x.tag === '利空';
      chips.push({
        t: good ? t('earnres.tag.good', '利多') : (bad ? t('earnres.tag.bad', '利空') : t('earnres.tag.neu', '中性')),
        c: good ? UP : (bad ? DOWN : '#64748b'),
        bg: good ? 'rgba(229,57,53,0.12)' : (bad ? 'rgba(23,163,74,0.12)' : 'rgba(100,116,139,0.12)'),
      });
    }
    ctx.font = `bold 11px ${fontStack}`;
    chips.forEach(ch => {
      const cw = ctx.measureText(ch.t).width + 16;
      if (cx + cw > 372) return;
      ctx.fillStyle = ch.bg;
      roundRect(ctx, cx, cardY + 12, cw, 21, 10);
      ctx.fill();
      ctx.fillStyle = ch.c;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.t, cx + cw / 2, cardY + 23);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      cx += cw + 6;
    });

    // 公司名（英文界面用英文名，中文/繁體界面用中文名并转繁）
    const nm = dispName(x) || '—';
    ctx.fillStyle = '#64748b';
    ctx.font = `13.5px ${fontStack}`;
    if (ctx.measureText(nm).width > 300) {
      let cut = nm;
      while (cut.length > 2 && ctx.measureText(cut + '…').width > 300) cut = cut.slice(0, -1);
      ctx.fillText(cut + '…', pad + 18, cardY + 51);
    } else {
      ctx.fillText(nm, pad + 18, cardY + 51);
    }

    // 列标题
    ctx.font = `10.5px ${fontStack}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(t('earnres.k.eps'), C2, cardY + 22);
    ctx.fillText(t('earnres.k.surprise'), C3, cardY + 22);
    ctx.fillText(t('earnres.k.revenue'), C4, cardY + 22);
    ctx.textAlign = 'right';
    ctx.fillText(t('earnres.k.react'), C5, cardY + 22);
    ctx.textAlign = 'left';

    // EPS 实际 / 预期
    ctx.font = `bold 15px ${fontStack}`;
    ctx.fillStyle = x.released ? '#0f172a' : '#94a3b8';
    ctx.fillText((x.eps != null ? fmtEps(x.eps) : '—') + ' / ' + (x.epsForecast != null ? fmtEps(x.epsForecast) : '—'),
                 C2, cardY + 45);

    // 超预期
    const sp = x.surprisePct;
    ctx.fillStyle = sp == null ? FLAT : (sp > 0 ? UP : (sp < 0 ? DOWN : FLAT));
    ctx.font = `bold ${sp == null ? 13 : 15}px ${fontStack}`;
    ctx.fillText(sp == null ? erSurpText(x) : fmtPctSigned(sp),
                 C3, cardY + 45);

    // 季度营收（上季数据灰显 + 标注）
    let revTxt, revSub = '';
    if (x.revenueRaw != null) {
      revTxt = '$' + fmtRevenueUsd(x.revenueRaw);
      if (x.revenueStale) revSub = t('earnres.chip.lastq', '上季');
      else if (x.revenueQoQ != null) revSub = t('earnres.chip.qoq', '环比') + fmtPctSigned(x.revenueQoQ);
    } else {
      revTxt = t('earnres.pending');
    }
    ctx.fillStyle = x.revenueRaw != null ? (x.revenueStale ? '#8791a3' : '#0f172a') : '#94a3b8';
    ctx.font = `bold ${x.revenueRaw != null ? 14.5 : 13}px ${fontStack}`;
    ctx.fillText(revTxt, C4, cardY + 45);
    let revRight = C4 + ctx.measureText(revTxt).width;
    if (revSub) {
      const w = ctx.measureText(revTxt).width;
      ctx.fillStyle = '#94a3b8';
      ctx.font = `10.5px ${fontStack}`;
      ctx.fillText(revSub, C4 + w + 5, cardY + 45);
      revRight = C4 + w + 5 + ctx.measureText(revSub).width;
    }

    // 发布后涨跌（附时段标签，说明取价区间：盘后 / 盘前 / 盘中）
    // 标签按需省略：若与左侧营收列挤在一起就只显示百分比，保证永不重叠
    const rTxt = rp == null ? '—' : fmtPctSigned(rp, 2);
    ctx.font = `bold 17px ${fontStack}`;
    const rW = ctx.measureText(rTxt).width;
    if (rp != null && x.reactionPhase) {
      ctx.font = `10px ${fontStack}`;
      const phTxt = phaseLabel(x.reactionPhase);
      if (C5 - rW - 6 - ctx.measureText(phTxt).width > revRight + 6) {
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'right';
        ctx.fillText(phTxt, C5 - rW - 6, cardY + 45);
      }
    }
    ctx.fillStyle = rColor;
    ctx.font = `bold 17px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(rTxt, C5, cardY + 45);
    ctx.textAlign = 'left';

    y += rowH + gap;
  });

  if (hidden > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `13px ${fontStack}`;
    ctx.fillText(t('earnres.more', '另有 ') + hidden + t('earnres.more2', ' 只未列出'), pad + 4, y + 18);
    y += moreH;
  }

  // ========== 底部 ==========
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pad, H - footerH + 12, W - pad * 2, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText(t('earnres.src', '数据来源：Nasdaq 财报日历 + 东方财富 · 仅供参考，不构成投资建议'), pad, H - 22);
  ctx.textAlign = 'right';
  ctx.fillText(PUBLIC_SHARE_URL || (location.host || ''), W - pad, H - 22);
  ctx.textAlign = 'left';

  // ========== 头像与收尾 ==========
  const finish = () => {
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.borderRadius = '16px';
    canvas.style.boxShadow = '0 8px 30px rgba(15,23,42,.18)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  };

  loadShareImg('/avatar-share.jpg', 3000).then(img => {
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    } else {
      drawAvatarPlaceholder(ctx, avatarX, avatarY, avatarSize, fontStack);
    }
    finish();
  });
}

// ---------------- 财报结果：单条「成绩单」分享图 ----------------
async function generateEarnResItemShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const x = S.shareEarnItem;
  if (!x) {
    preview.innerHTML = '<div class="share-img-empty">' + t('earnres.empty') + '</div>';
    S.shareCanvas = null;
    return;
  }
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  const UP = '#e53935', DOWN = '#17a34a', FLAT = '#6b7280';
  const COL = { main: '#0f172a', sub: '#8791a3', up: UP, down: DOWN };

  const W = 900, pad = 40, headerH = 150, compH = 152, metH = 200;
  const gapA = 24, gapB = 36, footerH = 64;
  const H = headerH + 36 + compH + gapA + metH + gapB + footerH;
  const compY = headerH + 36;
  const metY = compY + compH + gapA;

  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));   // 文案按当前语言自动翻译（英文界面出英文图）
  ctx.scale(2, 2);

  // 华尔街单股财报简报底图 + 黑金报头
  drawWsPaperBg(ctx, W, H, headerH, 'WALL STREET EQUITY BRIEF');

  const avatarSize = 72, avatarX = pad, avatarY = (headerH - avatarSize) / 2, ringW = 5;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${fontStack}`;
  ctx.fillText('美股财报结果', avatarX + avatarSize + 26, avatarY + 34);
  ctx.font = `15px ${fontStack}`;
  ctx.globalAlpha = 0.78;
  ctx.fillText('By 財報小動作  ·  看盘软件', avatarX + avatarSize + 26, avatarY + 62);
  ctx.globalAlpha = 1;

  const badgeW = 158, badgeH = 34, badgeX = W - pad - badgeW, badgeY = avatarY + 19;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EARNINGS CARD', badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // ===== 公司卡 =====
  const rp = x.reactionPct;
  const rColor = rp == null ? FLAT : (rp > 0.1 ? UP : (rp < -0.1 ? DOWN : FLAT));
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, pad, compY, W - pad * 2, compH, 14);
  ctx.fill();
  ctx.fillStyle = rColor;
  roundRect(ctx, pad, compY + 26, 5, compH - 52, 2.5);
  ctx.fill();

  // 代码 + 芯片
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 40px ${fontStack}`;
  const symTxt = String(x.symbol || '—');
  ctx.fillText(symTxt, pad + 28, compY + 66);
  let cx = pad + 28 + ctx.measureText(symTxt).width + 14;

  const chips = [];
  const lab = x.timeLabel;
  if (lab === '盘后') chips.push({ t: t('earnres.chip.after', '盘后'), c: '#f97316', bg: 'rgba(249,115,22,0.12)' });
  else if (lab === '盘前') chips.push({ t: t('earnres.chip.pre', '盘前'), c: '#3b82f6', bg: 'rgba(59,130,246,0.12)' });
  else if (lab) chips.push({ t: t('earnres.chip.tbd', '时间未定'), c: '#64748b', bg: 'rgba(100,116,139,0.12)' });
  if (x.dayLabel) {
    const isToday = x.dayLabel === '今日';
    chips.push({
      t: isToday ? t('earnres.chip.today', '今日') : t('earnres.chip.yday', '昨晚'),
      c: isToday ? '#7c3aed' : '#94a3b8',
      bg: isToday ? 'rgba(124,58,237,0.12)' : 'rgba(148,163,184,0.16)',
    });
  }
  ctx.font = `bold 14px ${fontStack}`;
  chips.forEach(ch => {
    const cw = ctx.measureText(ch.t).width + 20;
    if (cx + cw > 520) return;
    ctx.fillStyle = ch.bg;
    roundRect(ctx, cx, compY + 34, cw, 26, 13);
    ctx.fill();
    ctx.fillStyle = ch.c;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.t, cx + cw / 2, compY + 47);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    cx += cw + 8;
  });

  // 公司名
  const nm = dispName(x) || '—';
  ctx.fillStyle = '#64748b';
  ctx.font = `19px ${fontStack}`;
  if (ctx.measureText(nm).width > 470) {
    let cut = nm;
    while (cut.length > 2 && ctx.measureText(cut + '…').width > 470) cut = cut.slice(0, -1);
    ctx.fillText(cut + '…', pad + 28, compY + 108);
  } else {
    ctx.fillText(nm, pad + 28, compY + 108);
  }

  // 财季 · 净利
  const metaBits = [
    x.fiscalQuarter ? t('earnres.chip.lastq2', '财季') + ' ' + fqLabel(x.fiscalQuarter) : '',
    x.netIncomeRaw != null ? t('earnres.k.netincome', '净利润') + ' $' + fmtRevenueUsd(x.netIncomeRaw) : '',
  ].filter(Boolean).join('  ·  ');
  if (metaBits) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `13.5px ${fontStack}`;
    ctx.fillText(metaBits, pad + 28, compY + 138);
  }

  // 右侧：发布后涨跌 + 标签
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12px ${fontStack}`;
  ctx.textAlign = 'right';
  ctx.fillText(x.reactionPhase
    ? `${t('earnres.k.react')} · ${phaseLabel(x.reactionPhase)}`
    : t('earnres.k.react'), W - pad - 28, compY + 40);
  ctx.fillStyle = rColor;
  ctx.font = `bold 40px ${fontStack}`;
  ctx.fillText(rp == null ? '—' : fmtPctSigned(rp, 2), W - pad - 28, compY + 92);
  ctx.textAlign = 'left';
  let tagCls = 'none', tagTxt = '';
  if (x.released && x.tag) {
    tagTxt = x.tag === '利多' ? t('earnres.tag.good', '利多')
      : (x.tag === '利空' ? t('earnres.tag.bad', '利空') : t('earnres.tag.neu', '中性'));
    tagCls = x.tag === '利多' ? 'good' : (x.tag === '利空' ? 'bad' : 'neu');
  } else if (!x.released) {
    tagTxt = t('earnres.wait'); tagCls = 'wait';
  }
  if (tagTxt) {
    ctx.font = `bold 13px ${fontStack}`;
    const tgw = ctx.measureText(tagTxt).width + 24;
    const tgx = W - pad - 28 - tgw;
    const tgc = tagCls === 'good' ? UP : (tagCls === 'bad' ? DOWN : (tagCls === 'wait' ? '#3b74f2' : '#64748b'));
    const tgb = tagCls === 'good' ? 'rgba(229,57,53,0.12)' : (tagCls === 'bad' ? 'rgba(23,163,74,0.12)'
      : (tagCls === 'wait' ? 'rgba(59,116,242,0.12)' : 'rgba(100,116,139,0.12)'));
    ctx.fillStyle = tgb;
    roundRect(ctx, tgx, compY + 108, tgw, 27, 13);
    ctx.fill();
    ctx.fillStyle = tgc;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagTxt, tgx + tgw / 2, compY + 122);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // ===== 指标卡 =====
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, pad, metY, W - pad * 2, metH, 14);
  ctx.fill();

  const rows = earnResItemRows(x);
  rows.forEach((r, i) => {
    const c = i % 3, rw = Math.floor(i / 3);
    const colX = pad + 28 + c * 262;
    const labY = metY + 46 + rw * 92;
    const valY = metY + 84 + rw * 92;
    ctx.fillStyle = '#8791a3';
    ctx.font = `12.5px ${fontStack}`;
    ctx.fillText(r.k, colX, labY);
    ctx.fillStyle = COL[r.color] || COL.main;
    ctx.font = `bold 24px ${fontStack}`;
    ctx.fillText(r.v, colX, valY);
    if (r.sub) {
      const w = ctx.measureText(r.v).width;
      ctx.fillStyle = '#94a3b8';
      ctx.font = `11.5px ${fontStack}`;
      ctx.fillText(r.sub, colX + w + 6, valY);
    }
    // 分隔竖线（列之间）
    if (c > 0) {
      ctx.strokeStyle = '#eef2f8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(colX - 22, metY + 24 + rw * 92);
      ctx.lineTo(colX - 22, metY + 62 + rw * 92);
      ctx.stroke();
    }
  });
  // 行间分隔线
  ctx.strokeStyle = '#eef2f8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + 28, metY + 106);
  ctx.lineTo(W - pad - 28, metY + 106);
  ctx.stroke();

  // ===== 底部 =====
  const data = S.earnRes || {};
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pad, H - footerH + 12, W - pad * 2, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12.5px ${fontStack}`;
  ctx.fillText(
    [(data.date || '').replace(/-/g, '.'),
     t('earnres.src', '数据来源：Nasdaq 财报日历 + 东方财富 · 仅供参考，不构成投资建议')]
      .filter(Boolean).join('  ·  '),
    pad, H - 22);
  ctx.textAlign = 'right';
  ctx.fillText(PUBLIC_SHARE_URL || (location.host || ''), W - pad, H - 22);
  ctx.textAlign = 'left';

  // 头像 + 收尾
  const finish = () => {
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.borderRadius = '16px';
    canvas.style.boxShadow = '0 8px 30px rgba(15,23,42,.18)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  };
  loadShareImg('/avatar-share.jpg', 3000).then(img => {
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    } else {
      drawAvatarPlaceholder(ctx, avatarX, avatarY, avatarSize, fontStack);
    }
    finish();
  });
}

/* ================= 「大宗商品」分享（文字 / 图片） =================
   与 earnings 一样按 S.view 判定，不占用 S.shareContext。
   分享图把 82 个品种全部铺进一张图（5 列 × 按分组的紧凑卡片），而不是只放涨跌幅前几名。 */

// 分组标题的多语言标签（en 查 COM_GROUP_EN，zh-TW 走 SL 转繁）
function comGroupLabel(zh) { return SL(zh, COM_GROUP_EN[zh] || zh); }

// 摊平全部品种并带上分组名与最新行情；不改动 DOM，分享文案/图片共用
function commodityRows() {
  const out = [];
  COMMODITY_GROUPS.forEach(g => g.items.forEach(it => {
    const q = S.quotes[it.code] || {};
    out.push({
      code: it.code, name: it.name, group: g.title,
      price: q.price != null ? q.price : null,
      pct: q.changePct != null ? q.changePct : null,
      change: q.change != null ? q.change : null,
    });
  }));
  return out;
}

function commoditySummary() {
  const rows = commodityRows();
  const live = rows.filter(r => r.price != null && r.pct != null);
  const up = live.filter(r => r.pct > 0).length;
  const dn = live.filter(r => r.pct < 0).length;
  const flat = live.length - up - dn;
  const sorted = live.slice().sort((a, b) => b.pct - a.pct);
  return { rows, live, up, dn, flat, sorted };
}

function buildCommodityShareText() {
  const s = commoditySummary();
  if (!s.live.length) return t('com.empty');
  const head = `📦 ${SL('大宗商品期货', 'Commodity Futures')} · ${s.live.length}${SL(' 个品种', ' products')}`;
  const sub = `${SL('上涨', 'Up')} ${s.up} · ${SL('下跌', 'Down')} ${s.dn} · ${SL('平盘', 'Flat')} ${s.flat}`;
  const top = (arr, n) => arr.slice(0, n).map(r => `${r.name} ${fmtPctSigned(r.pct, 2)}`).join(' ｜ ');
  const lines = [
    `${SL('领涨', 'Top gainers')} ${top(s.sorted, 3)}`,
    `${SL('领跌', 'Top losers')} ${top(s.sorted.slice().reverse(), 3)}`,
  ];
  // 分板块涨跌均值，一眼看出商品板块轮动
  const groups = COMMODITY_GROUPS.map(g => {
    const rs = s.live.filter(r => r.group === g.title);
    if (!rs.length) return null;
    const avg = rs.reduce((a, r) => a + r.pct, 0) / rs.length;
    return `${comGroupLabel(g.title)}(${rs.length}) ${fmtPctSigned(avg, 1)}`;
  }).filter(Boolean);
  const grpTxt = [];
  for (let i = 0; i < groups.length; i += 3) grpTxt.push(groups.slice(i, i + 3).join(' · '));
  return `${head}\n${sub}\n──────────────\n${lines.join('\n')}\n──────────────\n`
    + `${grpTxt.join('\n')}\n──────────────\n`
    + SL('数据来源：看盘软件 · 新浪财经商品期货 · 仅供参考，不构成投资建议',
         'Source: Market App · Sina Finance commodity futures · For reference only');
}

// X（Twitter）精简版：≤270 字符，否则 intent URL 过长返回 431
function buildTwitterCommodityText(url) {
  const s = commoditySummary();
  const link = (typeof PUBLIC_SHARE_URL === 'string' && PUBLIC_SHARE_URL)
    ? `${PUBLIC_SHARE_URL.replace(/\/$/, '')}#commodity` : (url || '');
  if (!s.live.length) return `${SL('大宗商品期货', 'Commodity Futures')}\n${link}`;
  const g = s.sorted[0], l = s.sorted[s.sorted.length - 1];
  return `📦 ${SL('大宗商品期货', 'Commodity Futures')} ${s.live.length}${SL('个品种', '')}\n`
    + `${SL('涨', 'Up')} ${s.up} · ${SL('跌', 'Down')} ${s.dn}\n`
    + `↑ ${g.name} ${fmtPctSigned(g.pct, 2)}\n↓ ${l.name} ${fmtPctSigned(l.pct, 2)}\n${link}`;
}

async function generateCommodityShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const s = commoditySummary();
  if (!s.live.length) {
    preview.innerHTML = '<div class="share-img-empty">' + t('com.empty') + '</div>';
    S.shareCanvas = null;
    return;
  }
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  const UP = '#e53935', DOWN = '#17a34a', FLAT = '#6b7280';   // 红涨绿跌（国内惯例）

  const W = 980, pad = 30, headerH = 160, infoH = 128, footerH = 64;
  const COLS = 5, chipW = (W - pad * 2 - 10 * (COLS - 1)) / COLS, chipH = 42, chipGapY = 6;
  const groupLabelH = 26, groupGapY = 8;
  // 身高按「每组：标题 + ceil(n/5) 行卡片」实算，避免留白或截断
  let bodyH = 0;
  COMMODITY_GROUPS.forEach(g => {
    bodyH += groupLabelH + Math.ceil(g.items.length / COLS) * (chipH + chipGapY) + groupGapY;
  });
  const H = headerH + infoH + bodyH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));   // 文案按当前语言自动翻译（英文界面出英文图）
  ctx.scale(2, 2);

  // ========== 华尔街大宗商品行情底图 + 黑金报头 ==========
  drawWsPaperBg(ctx, W, H, headerH, 'WALL STREET COMMODITIES DESK');

  const avatarSize = 72, avatarX = pad + 10, avatarY = (headerH - avatarSize) / 2, ringW = 5;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 33px ${fontStack}`;
  ctx.fillText(SL('大宗商品期货', 'Commodity Futures'), avatarX + avatarSize + 26, avatarY + 34);
  ctx.font = `15px ${fontStack}`;
  ctx.globalAlpha = 0.78;
  ctx.fillText(SL('外盘 + 国内全品种 · 实时行情', 'Global + China futures · live'), avatarX + avatarSize + 26, avatarY + 62);
  ctx.globalAlpha = 1;

  const badgeW = 158, badgeH = 34, badgeX = W - pad - 10 - badgeW, badgeY = avatarY + 19;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`FUTURES · ${s.live.length}`, badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // ========== 信息区：涨跌家数 + 领涨/领跌 ==========
  let y = headerH + 34;
  const stats = [
    { t: `${SL('上涨', 'Up')} ${s.up}`, c: UP, bg: 'rgba(229,57,53,0.10)' },
    { t: `${SL('下跌', 'Down')} ${s.dn}`, c: DOWN, bg: 'rgba(23,163,74,0.10)' },
    { t: `${SL('平盘', 'Flat')} ${s.flat}`, c: FLAT, bg: 'rgba(100,116,139,0.12)' },
  ];
  let sx = pad + 10;
  stats.forEach(b => {
    ctx.font = `bold 15px ${fontStack}`;
    const bw = ctx.measureText(b.t).width + 32;
    ctx.fillStyle = b.bg;
    roundRect(ctx, sx, y - 21, bw, 32, 16);
    ctx.fill();
    ctx.fillStyle = b.c;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.t, sx + bw / 2, y - 5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    sx += bw + 10;
  });

  const g0 = s.sorted[0], l0 = s.sorted[s.sorted.length - 1];
  ctx.textAlign = 'right';
  ctx.font = `bold 15px ${fontStack}`;
  const lTxt = `${l0.name} ${fmtPctSigned(l0.pct, 2)}`;
  const gTxt = `${g0.name} ${fmtPctSigned(g0.pct, 2)}`;
  ctx.fillStyle = DOWN;
  ctx.fillText(`↓ ${lTxt}`, W - pad - 10, y - 11);
  ctx.fillStyle = UP;
  ctx.fillText(`↑ ${gTxt}`, W - pad - 10, y + 14);
  ctx.textAlign = 'left';

  y += 30;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12.5px ${fontStack}`;
  ctx.fillText(SL('按板块分组 · 数值为最新价 / 涨跌幅 · 国内期货以昨结算价为基准',
                  'Grouped by sector · price / change · China futures vs. prior settlement'), pad + 10, y + 8);
  y += 20;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  y += 16;

  // ========== 全部品种（按分组铺开） ==========
  const quoteOf = code => S.quotes[code] || {};
  COMMODITY_GROUPS.forEach(g => {
    // 分组标题
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 13px ${fontStack}`;
    const gl = comGroupLabel(g.title);
    ctx.fillText(gl, pad + 14, y + 17);
    const gw = ctx.measureText(gl).width;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `11.5px ${fontStack}`;
    ctx.fillText(`${g.items.length}`, pad + 14 + gw + 7, y + 17);
    // 均值（红涨绿跌）
    const rs = g.items.map(it => quoteOf(it.code)).filter(q => q.price != null && q.changePct != null);
    if (rs.length) {
      const avg = rs.reduce((a, q) => a + q.changePct, 0) / rs.length;
      ctx.fillStyle = avg > 0 ? UP : (avg < 0 ? DOWN : FLAT);
      ctx.font = `bold 12px ${fontStack}`;
      ctx.textAlign = 'right';
      ctx.fillText(fmtPctSigned(avg, 2), W - pad - 10, y + 17);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#3b82f6';
    roundRect(ctx, pad + 4, y + 7, 4, 14, 2);
    ctx.fill();
    y += groupLabelH;

    g.items.forEach((it, i) => {
      const col = i % COLS, row = Math.floor(i / COLS);
      const cx = pad + col * (chipW + 10);
      const cy = y + row * (chipH + chipGapY);
      const q = quoteOf(it.code);
      const has = q.price != null;
      const pct = has ? q.changePct : null;
      const c = pct == null ? FLAT : (pct > 0 ? UP : (pct < 0 ? DOWN : FLAT));

      ctx.fillStyle = '#ffffff';
      roundRect(ctx, cx, cy, chipW, chipH, 8);
      ctx.fill();
      ctx.strokeStyle = '#e6ecf5';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 左侧涨跌色条
      ctx.fillStyle = has ? c : '#cbd5e1';
      roundRect(ctx, cx, cy + 9, 3, chipH - 18, 1.5);
      ctx.fill();

      // 名称（过长截断，绝不溢出到邻格）
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 12px ${fontStack}`;
      let nm = it.name;
      while (nm.length > 2 && ctx.measureText(nm).width > 78) nm = nm.slice(0, -1);
      ctx.fillText(nm, cx + 11, cy + 18);

      ctx.fillStyle = '#8791a3';
      ctx.font = `10.5px ${fontStack}`;
      ctx.fillText(has ? cqNum(q.price) : '—', cx + 11, cy + 33);

      ctx.textAlign = 'right';
      ctx.fillStyle = c;
      ctx.font = `bold 13px ${fontStack}`;
      ctx.fillText(pct == null ? '—' : fmtPctSigned(pct, 2), cx + chipW - 10, cy + 18);
      ctx.fillStyle = '#9aa5b4';
      ctx.font = `10px ${fontStack}`;
      ctx.fillText(has ? cqSigned(q.change) : '', cx + chipW - 10, cy + 33);
      ctx.textAlign = 'left';
    });
    y += Math.ceil(g.items.length / COLS) * (chipH + chipGapY) + groupGapY;
  });

  // ========== 底部 ==========
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pad, H - footerH + 12, W - pad * 2, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText(SL('数据来源：新浪财经 · 商品期货（外盘 + 国内全品种）', 'Source: Sina Finance · commodity futures'), pad, H - 22);
  ctx.textAlign = 'right';
  ctx.fillText(PUBLIC_SHARE_URL || (location.host || ''), W - pad, H - 22);
  ctx.textAlign = 'left';

  // ========== 头像与收尾 ==========
  const finish = () => {
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.borderRadius = '16px';
    canvas.style.boxShadow = '0 8px 30px rgba(15,23,42,.18)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  };

  loadShareImg('/avatar-share.jpg', 3000).then(img => {
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    } else {
      drawAvatarPlaceholder(ctx, avatarX, avatarY, avatarSize, fontStack);
    }
    finish();
  });
}

// ---------------- 通用页面分享（非财报页） ----------------
function buildSiteShareText() {  const viewName = ({ calendar: t('nav.calendar'), news: t('nav.news'), signals: t('nav.signals'), earnings: t('nav.earnings'), institutions: t('nav.institutions') })[S.view] || t('share.view.watch');
  return `📈 ${t('app.name')} · ${viewName}\n${t('share.view.desc')}\nBy 財報小動作\n${shareLinkText()}`;
}

async function generateSiteShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';

  try {
  const viewMeta = {
    calendar: { name: t('nav.calendar'), desc: t('share.site.desc.calendar') },
    news: { name: t('nav.news'), desc: t('share.site.desc.news') },
    signals: { name: t('nav.signals'), desc: t('share.site.desc.signals') },
    earnings: { name: t('nav.earnings'), desc: t('share.site.desc.earnings') },
    institutions: { name: t('nav.institutions'), desc: t('share.site.desc.institutions') }
  }[S.view] || { name: t('share.view.watch'), desc: t('share.site.desc.watch') };

  // 指数 tab 下生成分享图时，标题/描述切换为全球指数
  const isIndexView = !S.view && S.market === 'index';
  const activeMeta = isIndexView ? { name: tw('全球股市指数'), desc: tw('各大洲主要大盘指数') } : viewMeta;

  const W = 900, pad = 40, headerH = 200, footerH = 60;

  // 根据页面准备内容摘要
  let contentRows = [];
  let hasContent = false;
  if (isIndexView) {
    contentRows = INDEX_GRID_GROUPS.map(g => ({ type: 'indexGroup', title: g.title, codes: g.codes }));
    hasContent = true;
  } else if (S.view === 'news') {
    const list = (S.newsFilter === 'important' ? (S.news || []).filter(x => x.important) : (S.news || [])).slice(0, 8);
    contentRows = list.map(x => ({
      type: 'news',
      time: x.time ? x.time.slice(5, 16) : '',
      title: x.title || '',
      source: x.source || '',
      important: x.important
    }));
    hasContent = contentRows.length > 0;
  } else if (S.view === 'signals') {
    const list = ((S.signals || {}).data || []).slice(0, 6);
    contentRows = list.map(x => ({
      type: 'signal',
      symbol: x.symbol || x.code || '—',
      name: x.name || '',
      sigType: x.type || '—', sigPos: x.pos || '', sigLevel: x.level || '',
      confidence: x.confidence != null ? (x.confidence * 100).toFixed(0) + '%' : '—'
    }));
    hasContent = contentRows.length > 0;
  } else if (S.view === 'calendar') {
    const cal = S.calendar || { report: [], aShareIPO: [] };
    const reportRows = (cal.report || []).slice(0, 4).map(x => ({
      type: 'calendar',
      date: x.appointDate || x.date || '—',
      title: `${x.name || x.code || '—'} · ${t('cal.earnings')}`,
      tag: t('cal.earnings')
    }));
    const ipoRows = (cal.aShareIPO || []).slice(0, 4).map(x => ({
      type: 'calendar',
      date: x.date || '—',
      title: `${x.name || x.code || '—'} · ${x.type || t('cal.newShare')}`,
      tag: x.market === '1' ? t('cal.convertible') : t('cal.ipo')
    }));
    contentRows = reportRows.concat(ipoRows).slice(0, 6);
    hasContent = contentRows.length > 0;
  } else if (S.view === 'institutions') {
    if (S.curInstitution) {
      const it = S.curInstitution;
      const top = (it.topHoldings || []).slice(0, 10);
      contentRows = top.map((h, i) => ({
        type: 'instHolding',
        rank: i + 1,
        ticker: h.ticker || '—',
        name: h.name || '',
        weight: h.weight != null ? h.weight + '%' : '—',
        change: h.change || 0,
        activity: h.activity || '持有'
      }));
      hasContent = contentRows.length > 0;
    } else {
      const items = (S.institutions || {}).institutions || [];
      contentRows = items.slice(0, 6).map(it => ({
        type: 'institution',
        name: dispName(it),
        style: optLabel(it.style),
        manager: tw(it.manager || ''),
        aum: it.aum || '—',
        holdings: it.holdingsCount ? fmtNum(it.holdingsCount) : '—',
        top: (it.topHoldings || []).slice(0, 5).map(h => h.ticker).filter(Boolean).join(' · ')
      }));
      hasContent = contentRows.length > 0;
    }
  }

  const titleH = 70;
  const contentPad = 24;
  let contentH = 280;
  let isIndexGrid = false;
  let cardW = 0, cardH = 82, colGap = 12, rowGap = 12, groupGap = 24;
  // 行高（用于计算和绘制两个分支，提到外层避免作用域不一致导致 rowH is not defined）
  const rowH = S.view === 'signals' ? 54 : (S.view === 'calendar' ? 52 : (S.view === 'institutions' ? (S.curInstitution ? 48 : 86) : 72));
  if (isIndexView) {
    isIndexGrid = true;
    cardW = (W - pad * 2 - contentPad * 2 - colGap * 2) / 3;
    let gridH = 0;
    contentRows.forEach(g => {
      const rows = Math.ceil(g.codes.length / 3);
      gridH += 38 + rows * cardH + (rows - 1) * rowGap + groupGap;
    });
    gridH -= groupGap;
    contentH = titleH + gridH + contentPad * 2 + 16;
  } else if (hasContent) {
    contentH = titleH + contentRows.length * rowH + contentPad * 2 + 16;
  }
  const H = headerH + contentH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));   // 文案按当前语言自动翻译（英文界面出英文图）
  ctx.scale(2, 2);

  // 华尔街全站行情简报底图 + 黑金报头
  drawWsPaperBg(ctx, W, H, headerH, 'WALL STREET MARKET TERMINAL');
  drawGhostKline(ctx, W, H, { top: headerH + 36, bottom: H - footerH, padX: pad, bars: 62, alpha: 0.055, up: '#b8821d', down: '#64748b', lineOnly: false });

  // 头像参数
  const avatarSize = 84;
  const avatarX = pad;
  const avatarY = (headerH - avatarSize) / 2;
  const ringW = 5;

  // 标题区
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 36px ${fontStack}`;
  ctx.fillText(t('app.name'), avatarX + avatarSize + 28, avatarY + 28);

  // By 財報小動作 — 加圆角边框
  const byText = 'By 財報小動作';
  ctx.font = `bold 17px ${fontStack}`;
  const byW = ctx.measureText(byText).width + 20;
  const byH = 30;
  const byX = avatarX + avatarSize + 28;
  const byY = avatarY + 58;
  roundRect(ctx, byX - 10, byY - 21, byW, byH, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.70)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(byText, byX, byY);

  // 随机投资名言 — 粗黑字体
  const quoteText = tw(randomShareQuote());
  ctx.font = `bold 13px ${fontStack}`;
  ctx.globalAlpha = 0.95;
  const qMaxW = W - pad * 2 - byX;
  const qDraw = truncateText(ctx, quoteText, qMaxW);
  ctx.fillText(qDraw, byX, byY + 28);
  ctx.globalAlpha = 1;

  // 右上角装饰徽章
  const badgeW = 116, badgeH = 34, badgeX = W - pad - badgeW, badgeY = avatarY + 24;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${fontStack}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(t('share.badge.live'), badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  // 中部：当前页面卡（半透明白，让背后的幻影 K 线微微透出）
  const cardY = headerH + 36;
  ctx.fillStyle = 'rgba(255,255,255,0.90)';
  roundRect(ctx, pad, cardY, W - pad * 2, contentH, 16);
  ctx.fill();
  // 左侧色条
  ctx.fillStyle = '#1e40af';
  roundRect(ctx, pad, cardY + 24, 5, contentH - 48, 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 30px ${fontStack}`;
  const instTitle = S.view === 'institutions' && S.curInstitution ? dispName(S.curInstitution) : '';
  const instSub = S.view === 'institutions' && S.curInstitution ? t('inst.top10', '前十大持仓') : '';
  ctx.fillText(instTitle || activeMeta.name, pad + 30, cardY + 58);
  ctx.fillStyle = '#64748b';
  ctx.font = `16px ${fontStack}`;
  ctx.fillText(instSub || activeMeta.desc, pad + 30, cardY + 94);

  if (isIndexGrid) {
    // 指数 tab：按大洲分组绘制卡片网格
    let y = cardY + titleH + contentPad;
    contentRows.forEach((g, gIdx) => {
      // 分组标题
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 18px ${fontStack}`;
      ctx.fillText(tw(g.title), pad + contentPad, y + 20);
      y += 38;
      const rows = Math.ceil(g.codes.length / 3);
      for (let i = 0; i < g.codes.length; i++) {
        const code = g.codes[i];
        const s = INDEX_TABLE_STOCKS.find(x => x.code === code);
        const q = S.quotes[code] || {};
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = pad + contentPad + col * (cardW + colGap);
        const cy = y + row * (cardH + rowGap);
        // 卡片背景
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        roundRect(ctx, x, cy, cardW, cardH, 10);
        ctx.fill();
        ctx.stroke();
        // 指数名称
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 15px ${fontStack}`;
        const name = tw(s ? s.name : code);
        ctx.fillText(truncateText(ctx, name, cardW - 24), x + 14, cy + 26);
        // 价格 / 涨跌幅
        const c = cls(q.changePct);
        const color = c === 'up' ? '#e53935' : c === 'down' ? '#17a34a' : '#6b7280';
        ctx.fillStyle = color;
        ctx.font = `bold 22px ${fontStack}`;
        const priceText = q.price != null ? fmt(q.price, 2) : '—';
        ctx.fillText(priceText, x + 14, cy + 58);
        ctx.font = `bold 13px ${fontStack}`;
        const chgText = q.changePct != null ? `${fmtSigned(q.change, 2)}  ${fmtSigned(q.changePct, 2)}%` : '—';
        ctx.textAlign = 'right';
        ctx.fillText(chgText, x + cardW - 14, cy + 58);
        ctx.textAlign = 'left';
      }
      y += rows * (cardH + rowGap) - rowGap + groupGap;
    });
  } else if (hasContent) {
    // 分隔线
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad + 24, cardY + titleH - 12);
    ctx.lineTo(W - pad - 24, cardY + titleH - 12);
    ctx.stroke();

    let y = cardY + titleH + contentPad;
    contentRows.forEach((row, idx) => {
      // 交替背景
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        roundRect(ctx, pad + 12, y - 8, W - pad * 2 - 24, rowH, 8);
        ctx.fill();
      }
      if (row.type === 'news') {
        const badge = row.important ? t('news.important') : (row.source || t('news.flash'));
        const badgeColor = row.important ? '#ef4444' : '#94a3b8';
        const badgeBg = row.important ? 'rgba(239,68,68,0.10)' : 'rgba(148,163,184,0.10)';
        ctx.font = `bold 12px ${fontStack}`;
        const bw = ctx.measureText(badge).width + 18;
        ctx.fillStyle = badgeBg;
        roundRect(ctx, pad + 30, y + 4, bw, 22, 11);
        ctx.fill();
        ctx.fillStyle = badgeColor;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(badge, pad + 30 + bw / 2, y + 15);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = '#0f172a';
        ctx.font = `16px ${fontStack}`;
        const title = truncateText(ctx, row.title, W - pad * 2 - 150);
        ctx.fillText(title, pad + 30 + bw + 12, y + 22);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `12px ${fontStack}`;
        ctx.fillText(row.time, W - pad - 34 - ctx.measureText(row.time).width, y + 22);
      } else if (row.type === 'signal') {
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 17px ${fontStack}`;
        ctx.fillText(row.symbol, pad + 30, y + 22);
        ctx.fillStyle = '#64748b';
        ctx.font = `14px ${fontStack}`;
        ctx.fillText(row.name, pad + 30 + ctx.measureText(row.symbol).width + 12, y + 22);
        const sigColor = row.sigType === 'EMA金叉' ? '#f59e0b' : (row.sigType === 'EMA死叉' ? '#ef4444' : '#3b82f6');
        ctx.fillStyle = sigColor + '1a';
        roundRect(ctx, W - pad - 150, y + 2, 70, 24, 12);
        ctx.fill();
        ctx.fillStyle = sigColor;
        ctx.font = `bold 12px ${fontStack}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(sigTypeLabel(row.sigType, row.sigPos, row.sigLevel), W - pad - 115, y + 14);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 13px ${fontStack}`;
        ctx.textAlign = 'right';
        ctx.fillText(row.confidence, W - pad - 24, y + 22);
        ctx.textAlign = 'left';
      } else if (row.type === 'calendar') {
        ctx.fillStyle = '#3b82f6';
        ctx.font = `bold 12px ${fontStack}`;
        ctx.fillText(row.date, pad + 30, y + 22);
        ctx.fillStyle = '#0f172a';
        ctx.font = `15px ${fontStack}`;
        const tagW = ctx.measureText(row.tag).width + 18;
        ctx.fillStyle = '#e0f2fe';
        roundRect(ctx, W - pad - 30 - tagW, y + 4, tagW, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#0369a1';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(row.tag, W - pad - 30 - tagW / 2, y + 15);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#334155';
        ctx.font = `15px ${fontStack}`;
        const title = truncateText(ctx, row.title, W - pad * 2 - 150 - tagW);
        ctx.fillText(title, pad + 30 + ctx.measureText(row.date).width + 16, y + 22);
      } else if (row.type === 'institution') {
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 17px ${fontStack}`;
        ctx.fillText(row.name, pad + 30, y + 24);
        if (row.style) {
          ctx.font = `12px ${fontStack}`;
          const sw = ctx.measureText(row.style).width + 14;
          ctx.fillStyle = '#ede9fe';
          roundRect(ctx, W - pad - 30 - sw, y + 6, sw, 22, 11);
          ctx.fill();
          ctx.fillStyle = '#7c3aed';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(row.style, W - pad - 30 - sw / 2, y + 17);
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        }
        ctx.fillStyle = '#64748b';
        ctx.font = `13px ${fontStack}`;
        ctx.fillText(`${row.manager} · AUM ${row.aum} · ${tw(t('inst.holdings'))} ${row.holdings}`, pad + 30, y + 48);
        if (row.top) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = `12px ${fontStack}`;
          ctx.fillText(`${tw(t('inst.top10'))}：${truncateText(ctx, row.top, W - pad * 2 - 90)}`, pad + 30, y + 70);
        }
      } else if (row.type === 'instHolding') {
        ctx.fillStyle = '#94a3b8';
        ctx.font = `bold 13px ${fontStack}`;
        ctx.fillText(String(row.rank), pad + 30, y + 22);
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 15px ${fontStack}`;
        ctx.fillText(row.ticker, pad + 56, y + 22);
        if (row.name) {
          ctx.fillStyle = '#64748b';
          ctx.font = `13px ${fontStack}`;
          ctx.fillText(truncateText(ctx, row.name, W - pad * 2 - 360), pad + 56 + ctx.measureText(row.ticker).width + 12, y + 22);
        }
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 13px ${fontStack}`;
        ctx.textAlign = 'right';
        ctx.fillText(row.weight, W - pad - 130, y + 22);
        const chgColor = row.change > 0 ? '#ef4444' : row.change < 0 ? '#10b981' : '#64748b';
        ctx.fillStyle = chgColor;
        ctx.fillText((row.change > 0 ? '+' : '') + row.change + '%', W - pad - 60, y + 22);
        ctx.textAlign = 'left';
        const actColor = row.activity === '新进' ? '#ef4444' : row.activity === '增持' ? '#f97316' : row.activity === '减持' ? '#10b981' : row.activity === '清仓' ? '#64748b' : '#3b82f6';
        ctx.fillStyle = actColor + '1a';
        const aw = ctx.measureText(row.activity).width + 14;
        roundRect(ctx, W - pad - 54 - aw, y + 4, aw, 22, 11);
        ctx.fill();
        ctx.fillStyle = actColor;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(row.activity, W - pad - 54 - aw / 2, y + 15);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
      y += rowH;
    });
  } else {
    const feats = [
      tw('📊 全市场实时行情自选看盘'),
      tw('🇺🇸 美股财报日历（盘前 / 盘后）'),
      tw('📰 全球市场 7x24 快讯'),
      tw('📶 技术信号每日扫描')
    ];
    ctx.font = `15px ${fontStack}`;
    ctx.fillStyle = '#334155';
    feats.forEach((f, i) => ctx.fillText(f, pad + 30, cardY + 134 + i * 30));
  }

  // 底部
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pad, H - footerH + 12, W - pad * 2, 1);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${fontStack}`;
  const siteLinkLine = shareLinkText();
  const isLocal = isLocalShareUrl(buildShareLink());
  const disclaimer = tw(t('share.disclaimer'));
  if (isLocal) {
    ctx.fillText(disclaimer, pad, H - 42);
    ctx.fillText(siteLinkLine, pad, H - 22);
  } else {
    ctx.fillText(disclaimer, pad, H - 22);
    ctx.textAlign = 'right';
    ctx.fillText(siteLinkLine.replace(/^👉 /, ''), W - pad, H - 22);
    ctx.textAlign = 'left';
  }

  let finalized = false;
  function finalize() {
    if (finalized) return;
    finalized = true;
    canvas.style.width = '100%';
    canvas.style.maxWidth = '380px';
    canvas.style.borderRadius = '16px';
    canvas.style.boxShadow = '0 8px 30px rgba(15,23,42,.18)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.closePath(); ctx.clip();
    ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
    ctx.restore();
    finalize();
  };
  img.onerror = () => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 32px ${fontStack}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('财', avatarX + avatarSize / 2, avatarY + avatarSize / 2);
    ctx.restore();
    finalize();
  };
  img.src = '/avatar-share.jpg';
  // 头像加载兜底：3 秒内无论成功失败都要出图
  setTimeout(() => { if (!finalized) finalize(); }, 3000);
  } catch (err) {
    console.error('generateSiteShareImage error:', err);
    const stack = (err && err.stack) ? String(err.stack).replace(/</g, '&lt;').split('\n').slice(0, 6).join('<br>') : '';
    preview.innerHTML = '<div style="color:#ef4444;padding:20px;text-align:center;font-size:13px;line-height:1.6">' +
      '<div style="font-size:15px;margin-bottom:8px">' + SL('生成失败：', 'Generation failed: ') + (err && err.message ? err.message : SL('未知错误', 'Unknown error')) + '</div>' +
      (stack ? '<details style="text-align:left;max-height:140px;overflow:auto;background:rgba(239,68,68,0.06);padding:8px;border-radius:6px;font-family:monospace;font-size:11px">' + stack + '</details>' : '') +
      '</div>';
  }
}

// ---------------- 单条新闻分享 ----------------
function openNewsShare(idxOrItem, e) {
  if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
  let item = null;
  if (idxOrItem && typeof idxOrItem === 'object') {
    item = idxOrItem;
  } else {
    let list = S.news || [];
    if (S.newsFilter === 'important') {
      list = list.filter(x => x.important);
    }
    item = list[idxOrItem];
  }
  if (!item) return;
  S.shareNews = item;
  S.shareContext = 'news';
  const pop = $('#globalSharePop');
  if (pop && !pop.hidden) {
    // 浮层已打开时直接刷新为当前快讯海报，不意外关闭
    switchShareMode('image');
    return;
  }
  toggleGlobalShare();
  switchShareMode('image');
}

// ---------------- K线个股分享 ----------------
function openKlShare(e) {
  if (e) e.stopPropagation();
  const code = S.cur;
  if (!code) return;
  const q = S.quotes[code] || {};
  const s = S.stocks.find(x => x.code === code) || S.virtual[code] || {};
  const market = s.market || (code.startsWith('sh') || code.startsWith('sz') ? 'a' : (code.startsWith('hk') ? 'hk' : (code.startsWith('us') || /^[A-Za-z]+$/.test(code) ? 'us' : 'a')));
  S.shareKl = {
    code: code,
    name: s.name || code,
    market: market,
    currency: q.currency || (market === 'us' ? 'USD' : (market === 'hk' ? 'HKD' : 'CNY')),
    price: q.price != null ? q.price : null,
    change: q.change != null ? q.change : null,
    changePct: q.changePct != null ? q.changePct : null,
    open: q.open != null ? q.open : null,
    high: q.high != null ? q.high : null,
    low: q.low != null ? q.low : null,
    preClose: q.prevClose != null ? q.prevClose : null,
    period: S.period || 'day'
  };
  S.shareContext = 'kline';
  toggleGlobalShare(e);
}

function buildKlShareText() {
  const k = S.shareKl || {};
  const isEn = (window.__lang || 'zh-CN') === 'en';
  const bare = String(k.code || '').replace(/^(sh|sz|bj|hk|us|idx_|hf_)/i, '').toUpperCase();
  const rawName = k.name || k.code || '—';
  const name = (isEn && /[\u4e00-\u9fff]/.test(rawName)) ? (bare || rawName) : tw(rawName);
  let line = isEn ? `📈 ${name} (${bare})` : `📈 ${name}（${k.code || ''}）`;
  if (k.price != null) line += `\n${SL('现价', 'Last')} $${k.price}`;
  if (k.changePct != null) line += `  ${k.change >= 0 ? '+' : ''}${k.changePct}%`;
  line += `\n${SL('By 財報小動作 · 看盘软件', 'By 財報小動作 · Market App')}\n${shareLinkText()}`;
  return line;
}

/* ================= X（推特）消息：知名美股博主 / 交易员 / 快讯账号（v182） ================= */
S.xnews = null;          // /api/xnews 响应缓存
S.xnewsFilter = '';      // '' = 全部，否则 handle
S.xnewsLoaded = false;
S.xnewsTimer = null;
S.xnewsRows = [];      // 当前过滤后的行（供翻译按钮按序号取回）
/* 译文缓存按推文 id 存，不挂在行对象上 —— loadXnews(true) 每 60s 会整个替换 S.xnews，
   挂在行对象上的缓存/展开态会跟着丢（v184 首版踩过） */
const _xnZhCache = new Map();   // key -> 中文译文
const _xnZhOpen = new Set();    // 当前展开的推文 key
/* key 必须用 handle|ms：SSR 解析出的 rest_id 大量为空且会重复（63 行里只有 6 个唯一值），
   拿它当 key 会让一条推文的展开/译文串到别的行上（v184 踩过，一次开了 5 个面板） */
function xnZhKey(r) { return String(r.handle) + '|' + String(r.ms); }
function xnZhRemember(k, zh) { if (_xnZhCache.size > 300) _xnZhCache.clear(); _xnZhCache.set(k, zh); }

function xAgo(ms) {
  const en = (window.__lang || 'zh-CN') === 'en';
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return en ? 'now' : SL('刚刚', 'now');
  if (m < 60) return en ? m + 'm' : m + SL(' 分钟前', 'm');
  const h = Math.floor(m / 60);
  if (h < 24) return en ? h + 'h' : h + SL(' 小时前', 'h');
  return en ? Math.floor(h / 24) + 'd' : Math.floor(h / 24) + SL(' 天前', 'd');
}

function xAbsTime(ms) {
  const d = new Date(ms), p = n => String(n).padStart(2, "0");
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

async function loadXnews(force) {
  if (S.xnews && !force) { renderXnews(); return; }
  try {
    S.xnews = await api('/api/xnews');
    S.xnewsLoaded = true;
  } catch (e) {
    if (!S.xnews) S.xnews = { ok: false, data: [], accounts: [] };
  }
  renderXnews();
}

function startXnewsTimer() {
  stopXnewsTimer();
  S.xnewsTimer = setInterval(() => { if (S.view === 'xnews' && !document.hidden) loadXnews(true); }, 60000);
}
function stopXnewsTimer() { if (S.xnewsTimer) { clearInterval(S.xnewsTimer); S.xnewsTimer = null; } }

/* ================= v192：美股个股消息（SEC 公告流） ================= */
S.usann = null;
S.usannFilter = 'major';

async function loadUsann(force) {
  if (S.usann && !force) { renderUsann(); return; }
  try {
    S.usann = await api('/api/usann' + (force ? '?force=1' : ''));
  } catch (e) {
    if (!S.usann) S.usann = { ok: false, data: [], stats: {} };
  }
  renderUsann();
}

function refreshUsannNow() {
  const st = $('#usannStat');
  if (st) st.textContent = SL('正在刷新…', 'Refreshing…');
  loadUsann(true);
}

function startUsannTimer() {
  stopUsannTimer();
  S.usannTimer = setInterval(() => { if (S.view === 'usann' && !document.hidden) loadUsann(true); }, 300000);
}
function stopUsannTimer() { if (S.usannTimer) { clearInterval(S.usannTimer); S.usannTimer = null; } }

/* ================= 7×24 全球财经实时电报（华尔街见闻 + 新浪7×24） ================= */
S.wire24 = null;
S.wire24Filter = 'all';
S.wire24Search = '';
S.wire24Timer = null;
S.wire24HeroIdx = 0;
S.wire24HeroTimer = null;

async function loadWire24(force) {
  if (S.wire24 && !force) { renderWire24(); return; }
  const st = $('#w24Status');
  if (st && force) st.textContent = '同步中…';
  try {
    S.wire24 = await api('/api/wire24' + (force ? '?force=1' : ''));
  } catch (e) {
    if (!S.wire24) S.wire24 = { ok: false, data: [] };
  }
  renderWire24();
}

function startWire24Timer() {
  stopWire24Timer();
  S.wire24Timer = setInterval(() => {
    if (S.view === 'wire24' && !document.hidden) loadWire24(true);
  }, 15000);
  S.wire24HeroTimer = setInterval(() => {
    if (S.view === 'wire24' && !document.hidden && S._w24HeroItems && S._w24HeroItems.length > 1) {
      S.wire24HeroIdx = (S.wire24HeroIdx + 1) % S._w24HeroItems.length;
      paintWire24HeroSlide();
    }
  }, 6000);
}
function stopWire24Timer() {
  if (S.wire24Timer) { clearInterval(S.wire24Timer); S.wire24Timer = null; }
  if (S.wire24HeroTimer) { clearInterval(S.wire24HeroTimer); S.wire24HeroTimer = null; }
}

function paintWire24HeroSlide() {
  const items = S._w24HeroItems || [];
  const hero = $('#w24Hero');
  if (!hero || !items.length) { if (hero) hero.hidden = true; return; }
  hero.hidden = false;
  const idx = S.wire24HeroIdx % items.length;
  const it = items[idx];
  const headline = tw(it.title || (it.content || '').slice(0, 44));
  const sub = tw(it.title ? (it.content || '') : (it.content || '').slice(44));
  setTxt($('#w24HeroTitle'), headline);
  setTxt($('#w24HeroSub'), sub.slice(0, 96) + (sub.length > 96 ? '…' : ''));
  setTxt($('#w24HeroSrc'), it.source || 'LIVE');
  setTxt($('#w24HeroTime'), (it.date ? it.date.slice(5) + ' ' : '') + (it.time || ''));
  const dots = $('#w24HeroDots');
  if (dots) {
    dots.innerHTML = items.map((_, i) => `<button class="w24-dot${i === idx ? ' active' : ''}" data-hi="${i}" aria-label="第${i + 1}条"></button>`).join('');
  }
}

function renderWire24() {
  const panel = $('#wire24Panel');
  const listEl = $('#wire24List');
  const emptyEl = $('#wire24Empty');
  if (!panel || !listEl) return;

  if (panel.dataset.bound !== '1') {
    panel.dataset.bound = '1';
    const fbar = $('#w24Filters');
    if (fbar) {
      fbar.addEventListener('click', e => {
        const b = e.target.closest('.w24-navtab');
        if (!b) return;
        S.wire24Filter = b.dataset.wf || 'all';
        fbar.querySelectorAll('.w24-navtab').forEach(x => x.classList.toggle('active', x === b));
        renderWire24();
      });
    }
    const si = $('#w24Search');
    if (si) si.addEventListener('input', e => { S.wire24Search = (e.target.value || '').trim().toLowerCase(); renderWire24(); });
    const dots = $('#w24HeroDots');
    if (dots) {
      dots.addEventListener('click', e => {
        const d = e.target.closest('.w24-dot');
        if (!d) return;
        S.wire24HeroIdx = +d.dataset.hi || 0;
        paintWire24HeroSlide();
      });
    }
    const hshare = $('#w24HeroShare');
    if (hshare) {
      hshare.addEventListener('click', e => {
        const items = S._w24HeroItems || [];
        const item = items[S.wire24HeroIdx % (items.length || 1)];
        if (item) openNewsShare({
          title: item.title || item.content.slice(0, 48),
          summary: item.content,
          source: item.source,
          time: item.date + ' ' + item.time,
          important: item.important,
          url: item.url
        }, e);
      });
    }
    listEl.addEventListener('click', e => {
      const sbtn = e.target.closest('.w24-share');
      if (sbtn) {
        e.stopPropagation();
        const idx = +sbtn.dataset.idx;
        const item = (S._w24Shown || [])[idx];
        if (item) openNewsShare({
          title: item.title || item.content.slice(0, 48),
          summary: item.content,
          source: item.source,
          time: item.date + ' ' + item.time,
          important: item.important,
          url: item.url
        }, e);
      }
    });
  }

  const d = S.wire24 || { data: [], updatedAt: '' };
  const all = d.data || [];
  const cntEl = $('#wire24Count');
  if (cntEl) cntEl.textContent = all.length || '—';
  const st = $('#w24Status');
  if (st) st.textContent = (d.updatedAt ? ('更新 ' + d.updatedAt) : '') + ` · ${all.length} 条`;

  // 焦点头图：优先取带标题或加红的重要快讯前 6 条
  const impFirst = all.filter(x => x.important || x.title).slice(0, 6);
  S._w24HeroItems = impFirst.length ? impFirst : all.slice(0, 6);
  paintWire24HeroSlide();

  let rows = all;
  if (S.wire24Filter === 'important') rows = rows.filter(x => x.important);
  else if (S.wire24Filter === 'wscn') rows = rows.filter(x => x.srcKey === 'wscn');
  else if (S.wire24Filter === 'sina') rows = rows.filter(x => x.srcKey === 'sina');
  if (S.wire24Search) {
    const kw = S.wire24Search;
    rows = rows.filter(x => ((x.title || '') + ' ' + (x.content || '') + ' ' + (x.source || '')).toLowerCase().includes(kw));
  }
  S._w24Shown = rows;

  if (!rows.length) {
    listEl.innerHTML = '';
    if (emptyEl) emptyEl.hidden = false;
    return;
  }
  if (emptyEl) emptyEl.hidden = true;

  listEl.innerHTML = rows.map((x, idx) => {
    const impCls = x.important ? ' is-imp' : '';
    const srcCls = x.srcKey === 'wscn' ? 'wscn' : 'sina';
    const titleHtml = x.title ? `<div class="w24-item-title">${tw(x.title)}</div>` : '';
    const contentHtml = x.content ? `<div class="w24-item-body">${tw(x.content)}</div>` : '';
    return `<div class="w24-tl-row${impCls}">
      <div class="w24-tl-rail">
        <span class="w24-tl-node"></span>
        <span class="w24-tl-time">${(x.time || '—').slice(0, 5)}</span>
      </div>
      <div class="w24-tl-card">
        <div class="w24-tl-meta">
          <span class="w24-src ${srcCls}">${x.source || ''}</span>
          <span class="w24-tl-sec">${x.time || ''}</span>
          ${x.important ? '<span class="w24-imp-tag">重磅</span>' : ''}
          <button class="w24-share" data-idx="${idx}" title="生成华尔街快讯分享图">📤 分享海报</button>
        </div>
        ${titleHtml}${contentHtml}
      </div>
    </div>`;
  }).join('');
}

function uaTypeClass(w) {
  return w <= 0 ? 'ua-t8k' : (w <= 2 ? 'ua-tmid' : (w <= 4 ? 'ua-tlow' : 'ua-tins'));
}

function renderUsann() {
  const list = $('#usannList');
  if (!list) return;
  // 过滤器只绑一次
  const fb = $('#usannPanel');
  if (fb && fb.dataset.bound !== '1') {
    fb.dataset.bound = '1';
    fb.querySelectorAll('.ua-fbtn:not(.refresh)').forEach(b => {
      b.onclick = () => {
        S.usannFilter = b.dataset.f;
        fb.querySelectorAll('.ua-fbtn:not(.refresh)').forEach(x => x.classList.toggle('active', x === b));
        renderUsann();
      };
    });
  }
  const d = S.usann || { data: [], stats: {} };
  const all = d.data || [];
  const f = S.usannFilter;
  const mine = new Set((S.stocks || []).filter(s => s.market === 'us').map(s => s.code));
  let rows = all;
  if (f === 'major') rows = all.filter(x => x.weight <= 3);
  else if (f === 'mine') rows = all.filter(x => mine.has('us' + x.code));
  const cnt = $('#usannCount');
  if (cnt) cnt.textContent = rows.length || '—';
  const st = $('#usannStat');
  if (st) {
    const s = d.stats || {};
    st.textContent = rows.length + ' ' + SL('条', 'items') + ' · ' +
      new Set(rows.map(x => x.code)).size + ' ' + SL('只个股', 'stocks') +
      (d.updatedAt ? ' · ' + SL('更新于 ', 'updated ') + d.updatedAt.slice(5, 16) : '');
  }
  if (!rows.length) {
    list.innerHTML = '<div class="xn-empty">' + (d.ok ? t('usann.empty') : t('usann.err')) + '</div>';
    return;
  }
  const keep = list.scrollTop;
  list.innerHTML = rows.map(x => {
    const isMine = mine.has('us' + x.code);
    return '<div class="ua-row" data-url="' + xEsc(x.url || '') + '" data-code="' + xEsc(x.code || '') + '">' +
      '<span class="ua-code' + (isMine ? ' mine' : '') + '" data-open-code="' + xEsc(x.code || '') + '" title="' + t('usann.openK') + '">' + xEsc(x.code || '—') + '</span>' +
      '<div class="ua-body">' +
      '<div class="ua-meta"><b class="ua-name">' + tw(x.name || '') + '</b>' +
      '<span class="ua-tag ' + uaTypeClass(x.weight) + '">' + xEsc(x.type || '') + '</span>' +
      '<span class="ua-time">' + xEsc(x.date || '') + '</span></div>' +
      '<div class="ua-text">' + xEsc(x.title || '') + '</div>' +
      '</div></div>';
  }).join('');
  list.querySelectorAll('.ua-row').forEach(el => {
    el.onclick = ev => {
      const t = ev.target && ev.target.closest ? ev.target.closest('[data-open-code]') : null;
      if (t) {                       // 点代码 → 打开该股 K 线，不跳新闻
        ev.stopPropagation();
        const code = 'us' + t.dataset.openCode;
        if (/^[A-Z.\-]{1,12}$/.test(t.dataset.openCode || '')) { S.cur = code; openKl(code); }
        return;
      }
      const u = el.dataset.url;
      if (u) window.open(u, '_blank', 'noopener');
    };
  });
  list.scrollTop = keep;
}

/* ================= v183：搜索 X 上的人 + 关注 ================= */
S.xsearch = null;
S.xsearchQ = '';
S.xsearchBusy = false;
S.xaccounts = null;

async function apiPost(path, body, timeoutMs) {
  const opt = {
    method: 'POST', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  };
  if (!timeoutMs) return await (await fetch(path, opt)).json();
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(path, Object.assign({ signal: ctrl.signal }, opt));
    return await r.json();
  } finally {
    clearTimeout(tid);
  }
}

function xAvatarUrl(u) {
  if (!u) return '';
  return '/api/xavatar?u=' + encodeURIComponent(String(u).replace(/^https?:\/\/pbs\.twimg\.com/, ''));
}

function xAvaHtml(name, handle, avatar, cls) {
  const c = cls || 'xn-rava';
  if (avatar) return '<img class="' + c + '" loading="lazy" alt="" src="' + xAvatarUrl(avatar) + '">';
  const ch = String(name || handle || '?').trim().slice(0, 1).toUpperCase();
  return '<span class="' + c + ' xn-ava-txt">' + xEsc(ch) + '</span>';
}

function xFmtNum(n) {
  n = Number(n) || 0;
  if (n >= 1e8) return (n / 1e8).toFixed(1) + SL('亿', 'B');
  if (n >= 1e4) return (n / 1e4).toFixed(1) + SL('万', 'W');
  return n ? String(n) : '';
}

async function loadXaccounts() {
  try { S.xaccounts = await api('/api/xaccounts'); } catch (e) { if (!S.xaccounts) S.xaccounts = null; }
}

function xnSetBusy(on) {
  const b = $('#xnSearchBtn'), f = $('#xnFollowBtn');
  if (b) b.disabled = !!on;
  if (f) f.disabled = !!on;
}

async function xnSearch() {
  const inp = $('#xnSearchInput');
  if (!inp) return;
  const q = String(inp.value || '').trim();
  if (!q) { xnShowRecommend(); return; }
  if (S.xsearchBusy) return;
  S.xsearchBusy = true; S.xsearchQ = q;
  xnSetBusy(true);
  const box = $('#xnResults');
  if (box) { box.hidden = false; box.innerHTML = '<div class="xn-rmsg">' + t('xn.searching') + '</div>'; }
  try {
    S.xsearch = await api('/api/xsearch?q=' + encodeURIComponent(q), 60000);
  } catch (e) {
    S.xsearch = { ok: false, results: [] };
  }
  S.xsearchBusy = false;
  xnSetBusy(false);
  xnRenderResults(S.xsearch);
}

function xnRowHtml(r) {
  const meta = [];
  meta.push('<span class="xn-rhandle">@' + xEsc(r.handle) + '</span>');
  const fn = xFmtNum(r.followers);
  if (fn) meta.push('<span class="xn-rfol">' + SL('粉丝 ', '') + fn + SL('', ' followers') + '</span>');
  return '<div class="xn-rrow">' +
    xAvaHtml(r.name, r.handle, r.avatar) +
    '<div class="xn-rinfo">' +
    '<div class="xn-rname">' + xEsc(r.name || r.handle) +
    (r.verified ? '<i class="xn-rver" title="verified">\u2713</i>' : '') + '</div>' +
    '<div class="xn-rmeta">' + meta.join('') + '</div>' +
    (r.bio ? '<div class="xn-rbio">' + xEsc(r.bio) + '</div>' : '') +
    '</div>' +
    '<button class="xn-rbtn' + (r.following ? ' on' : '') + '" data-h="' + xEsc(r.handle) + '" data-on="' + (r.following ? '1' : '0') + '">' +
    (r.following ? t('xn.following') : t('xn.follow')) + '</button>' +
    '</div>';
}

function xnBindRows() {
  const box = $('#xnResults');
  if (!box) return;
  box.querySelectorAll('.xn-rbtn').forEach(b => {
    b.onclick = async ev => {
      ev.stopPropagation();
      const h = b.dataset.h;
      const on = b.dataset.on === '1';
      b.disabled = true;
      let res = null;
      try { res = await apiPost('/api/xfollow', { handle: h, action: on ? 'del' : 'add' }); } catch (e) {}
      b.disabled = false;
      if (!res || !res.ok) {
        if (res && res.error === 'default') { xnToast(SL('内置账号不可取消', 'Built-in account cannot be removed')); }
        else xnToast(t('xn.fail'));
        return;
      }
      b.dataset.on = on ? '0' : '1';
      b.classList.toggle('on', !on);
      b.textContent = on ? t('xn.follow') : t('xn.following');
      xnSyncFollowState(h, !on);
      xnToast(on ? t('xn.unfollowed') : t('xn.followed'));
      S.xnews = null;
      await loadXnews(true);
      await loadXaccounts();
      xnRefreshSoon();
    };
  });
  box.querySelectorAll('.xn-rrow').forEach(el => {
    el.onclick = () => {
      const h = el.querySelector('.xn-rbtn');
      if (h) window.open('https://x.com/' + h.dataset.h, '_blank', 'noopener');
    };
  });
}

let _xnToastTid = null;
/* 关注/取关后，新账号的首轮抓取在后台进行，主动多刷两次把它的推文拉进列表 */
function xnRefreshSoon() {
  [3000, 8000].forEach(ms => setTimeout(async () => {
    if (typeof S === 'undefined' || S.view !== 'xnews' || document.hidden) return;
    S.xnews = null;
    await loadXnews(true);
  }, ms));
}

function xnToast(msg) {
  let el = $('#xnToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'xnToast'; el.className = 'xn-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  if (_xnToastTid) clearTimeout(_xnToastTid);
  _xnToastTid = setTimeout(() => el.classList.remove('show'), 2600);
}

/* 语言切换 / 轮询重绘时，同步刷新搜索或推荐面板（动态内容不在 data-i18n 覆盖范围内） */
function xnRepaintResults() {
  const box = $('#xnResults');
  if (!box || box.hidden) return;
  const inp = $('#xnSearchInput');
  const q = inp ? String(inp.value || '').trim() : '';
  try {
    if (q && S.xsearch) xnRenderResults(S.xsearch);
    else if (!q) xnShowRecommend();
  } catch (e) {}
}

/* 关注/取关后同步本地缓存，避免随后的重绘把按钮打回原状态 */
function xnSyncFollowState(handle, on) {
  const h = String(handle || '').toLowerCase();
  try {
    if (S.xsearch && S.xsearch.results) {
      S.xsearch.results.forEach(r => { if (String(r.handle).toLowerCase() === h) r.following = !!on; });
    }
    if (S.xaccounts && S.xaccounts.accounts) {
      S.xaccounts.accounts = S.xaccounts.accounts.filter(a => String(a.handle).toLowerCase() !== h);
      if (on) S.xaccounts.accounts.push({ handle: handle, name: handle, avatar: '', bio: '', custom: true });
    }
  } catch (e) {}
}

function xnRenderResults(d) {
  const box = $('#xnResults');
  if (!box) return;
  box.hidden = false;
  if (!d || !d.ok) {
    box.innerHTML = '<div class="xn-rmsg">' + t('xn.fail') + '</div>';
    return;
  }
  const rows = d.results || [];
  if (!rows.length) {
    box.innerHTML = '<div class="xn-rmsg">' + t('xn.nohit') + '<br><span class="xn-rtip">' +
      xEsc(d.hint || t('xn.tip')) + '</span></div>';
    return;
  }
  box.innerHTML = '<div class="xn-rhead">' + t('xn.results') + ' · ' + rows.length + '</div>' +
    rows.map(xnRowHtml).join('');
  xnBindRows();
}

function xnShowRecommend() {
  const box = $('#xnResults');
  if (!box) return;
  const pool = (S.xaccounts && S.xaccounts.pool) || [];
  const mine = {};
  ((S.xnews && S.xnews.accounts) || []).forEach(a => { mine[String(a.handle).toLowerCase()] = 1; });
  box.hidden = false;
  if (!pool.length) {
    box.innerHTML = '<div class="xn-rmsg">' + t('xn.tip') + '</div>';
    return;
  }
  box.innerHTML = '<div class="xn-rhead">' + t('xn.recommend') + ' · ' + pool.length + '</div>' +
    pool.map(p => xnRowHtml({
      handle: p.handle, name: p.name, bio: p.bio || '', avatar: p.avatar || '',
      following: !!mine[String(p.handle).toLowerCase()], followers: 0, verified: false
    })).join('');
  xnBindRows();
}

async function xnDoFollow() {
  const inp = $('#xnSearchInput');
  const h = inp ? String(inp.value || '').trim() : '';
  if (!h) { xnToast(t('xn.tip')); return; }
  xnSetBusy(true);
  let res = null;
  try { res = await apiPost('/api/xfollow', { handle: h, action: 'add' }); } catch (e) {}
  xnSetBusy(false);
  if (!res || !res.ok) { xnToast(res && res.error === 'bad handle' ? t('xn.nohit') : t('xn.fail')); return; }
  xnToast(res.already ? t('xn.following') : t('xn.followed'));
  await xnSearch();          // 先重搜，拿到带正确 following 标记的结果
  S.xnews = null;
  await loadXnews(true);
  await loadXaccounts();
  xnRefreshSoon();
}

function xnInitSearch() {
  const inp = $('#xnSearchInput'), btn = $('#xnSearchBtn'), fb = $('#xnFollowBtn');
  if (!inp || !btn) return;
  if (inp.dataset.bound === '1') return;
  inp.dataset.bound = '1';
  btn.onclick = () => xnSearch();
  inp.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') { ev.preventDefault(); xnSearch(); }
    else if (ev.key === 'Escape') { inp.blur(); const b = $('#xnResults'); if (b) b.hidden = true; }
  });
  if (fb) fb.onclick = () => xnDoFollow();
  const auto = $('#xnAutoChk');
  if (auto && auto.dataset.bound !== '1') {
    auto.dataset.bound = '1';
    auto.checked = xnAutoOn();
    auto.onchange = () => xnAutoSet(auto.checked);
  }
  const box = $('#xnResults');
  if (box) box.addEventListener('click', ev => { if (ev.target === box) box.hidden = true; });
}

function xEsc(t) { return String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

function xRichText(t) {
  let h = xEsc(t);
  // t.co 链接可点击；$TICKER 高亮
  h = h.replace(/https:\/\/t\.co\/[A-Za-z0-9]+/g, m => '<a class="xn-link" href="' + m + '" target="_blank" rel="noopener">' + m.replace("https://t.co/", "t.co/") + '</a>');
  h = h.replace(/\$([A-Z]{1,6})\b/g, '<b class="xn-cas">$$1</b>');
  return h;
}

function renderXnews() {
  const list = $('#xnewsList'), head = $('#xnewsHead'), cnt = $('#xnewsCount');
  if (!list) return;
  const d = S.xnews;
  //抓取失败原因分类（最常见是本地代理没启动，直接说明比"正在抓取"干等更好）
  const _errs = ((d && d.accounts) || []).map(a => a.err).filter(Boolean);
  const _proxyDown = _errs.some(e => /timed out|handshake|Temporary failure|Name or service|Connection refused|not resolve/i.test(e));
  if ((!d || !S.xnewsLoaded) && _proxyDown) {
    list.innerHTML = '<div class="xn-empty">' + t('xnews.noproxy') + '</div>';
    return;
  }
  if (!d || !S.xnewsLoaded) { list.innerHTML = '<div class="xn-empty">' + t('xnews.empty') + '</div>'; return; }
  xnInitSearch();
  const keepScroll = list.scrollTop;
  const _bar = $('#xnBar');
  if (_bar && typeof _hasBackend !== 'undefined') _bar.hidden = !_hasBackend;
  if (!S.xaccounts) loadXaccounts();
  xnInitSearch();
  xnRepaintResults();
  const rows = (d.data || []).filter(r => !S.xnewsFilter || r.handle === S.xnewsFilter);
  if (cnt) cnt.textContent = String((d.data || []).length);
  const accs = d.accounts || [];
  const allRows = d.data || [];
  const latest = allRows.length ? xAgo(allRows[0].ms) : '—';
  // 右栏顶部：最新时间 + 规模（给推文流一个语境，避免只有孤零零的数字）
  const mtop = $('#xnMainTop');
  if (mtop) {
    mtop.innerHTML =
      '<span class="xn-stat">' + SL('最新', 'Newest') + ' <b>' + latest + '</b></span>' +
      '<span class="xn-mstat">' + allRows.length + ' ' + SL('条推文', 'posts') + ' · ' +
      accs.length + ' ' + SL('个账号', 'accounts') + '</span>';
  }
  if (head) {
    let chips = '<button class="xn-chip' + (S.xnewsFilter === "" ? " active" : "") + '" data-h="">' + t("xnews.all") + '</button>';
    chips += accs.map(a => '<button class="xn-chip' + (S.xnewsFilter === a.handle ? " active" : "") + '" data-h="' + a.handle + '" title="@' + a.handle + '">' +
      '<span class="xn-chip-t">' + xEsc(a.name) + '</span>' +
      (a.custom ? '<i class="xn-x" data-del="' + xEsc(a.handle) + '" title="' + t("xn.del") + '">\u00d7</i>' : '') + "</button>").join("");
    head.innerHTML = '<div class="xn-chips">' + chips + '</div>';
    head.querySelectorAll('.xn-chip').forEach(ch => {
      ch.onclick = async ev => {
        const x = ev.target && ev.target.closest ? ev.target.closest('.xn-x') : null;
        if (x) {
          ev.stopPropagation();
          let r = null;
          try { r = await apiPost('/api/xfollow', { handle: x.dataset.del, action: 'del' }); } catch (e) {}
          if (r && r.ok) {
            if (S.xnewsFilter === x.dataset.del) S.xnewsFilter = '';
            xnSyncFollowState(x.dataset.del, false);
            xnToast(t('xn.unfollowed'));
            S.xnews = null;
            await loadXnews(true);
            await loadXaccounts();
            xnRefreshSoon();
          } else xnToast(t('xn.fail'));
          return;
        }
        S.xnewsFilter = ch.dataset.h || ''; renderXnews();
      };
    });
  }
  if (!rows.length) {
    //抓取失败优先按原因分类：代理未启动时给出可操作提示，而不是干等"正在抓取"
    list.innerHTML = '<div class="xn-empty">' +
      (_proxyDown ? t('xnews.noproxy') : (d.ok ? t("xnews.empty") : t("xnews.err"))) + '</div>';
    return;
  }
  S.xnewsRows = rows;   // 供 xnToggleTrans 按序号取回同一条
  list.innerHTML = rows.map((r, i) => {
    const ava = r.avatar
      ? '<img class="xn-ava" loading="lazy" alt="" src="/api/xavatar?u=' + encodeURIComponent(String(r.avatar).replace("https://pbs.twimg.com", "")) + '">'
      : '<span class="xn-ava xn-ava-txt">' + xEsc(String(r.name || r.handle || "?").slice(0, 1).toUpperCase()) + '</span>';
    const _zk = xnZhKey(r);
    const _zh = _xnZhCache.get(_zk) || '';
    const _open = _xnZhOpen.has(_zk) && !!_zh;
    const transBtn = xnNeedsTrans(r.text)
      ? '<button class="xn-trans-btn' + (_open ? ' on' : '') + '" data-trans-i="' + i + '" title="' + t('news.translate') + '">' + (_open ? t('news.hideTrans') : t('xn.trans')) + '</button>'
      : '';
    const open = _open;
    return '<div class="xn-row" data-url="' + r.url + '" data-i="' + i + '">' + ava +
      '<div class="xn-body">' +
      '<div class="xn-meta"><b class="xn-name">' + xEsc(r.name) + '</b><span class="xn-handle">@' + xEsc(r.handle) + '</span><span class="xn-time" title="' + xAbsTime(r.ms) + '">' + xAgo(r.ms) + '</span>' + transBtn + '</div>' +
      '<div class="xn-text">' + xRichText(r.text) + '</div>' +
      '<div class="xn-trans" id="xnTrans' + i + '"' + (open ? '' : ' hidden') + '>' +
      (open ? '<div class="xn-trans-text">' + xEsc(_zh) + '</div>' : '') +
      '</div>' +
      '</div></div>';
  }).join("");
  list.querySelectorAll('.xn-row').forEach(el => {
    el.onclick = () => { const u = el.dataset.url; if (u) window.open(u, "_blank", "noopener"); };
  });
  list.querySelectorAll('.xn-trans-btn').forEach(btn => {
    btn.onclick = ev => { ev.stopPropagation(); xnToggleTrans(Number(btn.dataset.transI), btn); };
  });
  list.scrollTop = keepScroll;   // 轮询重绘不打断阅读位置
  xnAutoTranslate();
}

/* ===== v191：自动翻译（无需点「译」，推文直接显示中文）===== */
const XN_AUTO_KEY = 'xn_auto_zh';
let _xnAutoRun = 0;         // 每次调度自增，用于作废上一轮的 in-flight 请求
const XN_AUTO_BATCH = 10;   // 每批条数（后端并发 4 路）
const XN_AUTO_MAX = 60;     // 单次最多翻多少条（保护免费额度）

function xnAutoOn() {
  try { return localStorage.getItem(XN_AUTO_KEY) !== '0'; } catch (e) { return true; }
}
function xnAutoSet(on) {
  try { localStorage.setItem(XN_AUTO_KEY, on ? '1' : '0'); } catch (e) {}
  if (on) xnAutoTranslate(true);
}

/* 逐条把译文就地写进行内DOM（不整表重绘，避免打断滚动位置与已展开状态） */
function xnPatchRow(i, zh) {
  const el = document.querySelector('.xn-row[data-i="' + i + '"]');
  if (!el) return;
  const panel = el.querySelector('.xn-trans');
  if (panel) {
    panel.hidden = false;
    panel.innerHTML = '<div class="xn-trans-text">' + xEsc(zh) + '</div>';
  }
  const btn = el.querySelector('.xn-trans-btn');
  if (btn) { btn.classList.add('on'); btn.textContent = t('news.hideTrans'); }
}

async function xnAutoTranslate(force) {
  if (!xnAutoOn() && !force) return;
  const rows = S.xnewsRows || [];
  const todo = [];
  for (let i = 0; i < rows.length && todo.length < XN_AUTO_MAX; i++) {
    const r = rows[i];
    if (!r || !xnNeedsTrans(r.text)) continue;
    const k = xnZhKey(r);
    if (_xnZhCache.get(k)) continue;
    todo.push({ i, k, text: String(r.text || '').slice(0, 900) });
  }
  if (!todo.length) return;
  const run = ++_xnAutoRun;
  for (let b = 0; b < todo.length; b += XN_AUTO_BATCH) {
    if (run !== _xnAutoRun) return;               // 期间又调度了新的一轮，放弃本轮
    const chunk = todo.slice(b, b + XN_AUTO_BATCH);
    // 先占位「翻译中」，让用户看到进度而不是空白
    chunk.forEach(c => {
      const box = document.getElementById('xnTrans' + c.i);
      if (box && box.hidden) {
        box.hidden = false;
        box.innerHTML = '<span class="xn-trans-loading">' + t('xn.transing') + '</span>';
      }
    });
    let res = null;
    try { res = await apiPost('/api/xtrans', { items: chunk.map(c => c.text) }, 40000); } catch (e) {}
    if (run !== _xnAutoRun) return;
    const arr = (res && res.data) || [];
    chunk.forEach((c, j) => {
      const zh = String(arr[j] || '').trim();
      if (!zh) {
        const box = document.getElementById('xnTrans' + c.i);
        if (box) { box.hidden = true; box.innerHTML = ''; }
        return;
      }
      const zhTw = tw(zh);
      xnZhRemember(c.k, zhTw);
      _xnZhOpen.add(c.k);
      xnPatchRow(c.i, zhTw);
    });
  }
}

/* 推文中文翻译：按行展开，缓存到数据对象上（轮询重绘不重翻） */
function xnNeedsTrans(s) {
  const t0 = String(s || "");
  if (t0.length < 3) return false;
  const cjk = (t0.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length;
  return cjk / Math.max(1, t0.replace(/\s+/g, "").length) < 0.25;
}

async function xnToggleTrans(i, btn) {
  const rows = S.xnewsRows || [];
  const r = rows[i];
  if (!r) return;
  const zk = xnZhKey(r);
  const panel = $('#xnTrans' + i);
  if (!panel) return;
  const setBtn = on => { if (btn) { btn.classList.toggle('on', on); btn.textContent = on ? t('news.hideTrans') : t('xn.trans'); } };
  if (_xnZhOpen.has(zk)) {
    _xnZhOpen.delete(zk); panel.hidden = true; setBtn(false); return;
  }
  _xnZhOpen.add(zk);
  panel.hidden = false; setBtn(true);
  const hit = _xnZhCache.get(zk);
  if (hit) { panel.innerHTML = '<div class="xn-trans-text">' + xEsc(hit) + '</div>'; return; }
  panel.innerHTML = '<span class="xn-trans-loading">' + t('xn.transing') + '</span>';
  try {
    // 走批量接口（与自动翻译同一条链路），单条也用 POST 保持一致
    const r0 = await apiPost('/api/xtrans', { items: [String(r.text || '').slice(0, 900)] }, 30000);
    const d = (r0 && r0.data && r0.data[0]) ? { ok: true, text: r0.data[0] } : null;
    if (d && d.ok && d.text) {
      const zh = tw(String(d.text).trim());
      xnZhRemember(zk, zh);
      panel.innerHTML = '<div class="xn-trans-text">' + xEsc(zh) + '</div>';
    } else {
      _xnZhOpen.delete(zk);
      panel.innerHTML = '<span class="xn-trans-err">' + t('xn.transErr') + '</span>';
      setBtn(false);
    }
  } catch (e) {
    _xnZhOpen.delete(zk);
    panel.innerHTML = '<span class="xn-trans-err">' + t('xn.transErr') + '</span>';
    setBtn(false);
  }
}

function buildXnewsShareText() {
  const rows = ((S.xnews && S.xnews.data) || []).slice(0, 5);
  const line = rows.map(r => {
    const t1 = String(r.text || "").replace(/\s+/g, " ").trim();
    return "· " + r.name + ": " + t1.slice(0, 70) + (t1.length > 70 ? "…" : "");
  }).join("\n");
  return `\u{1D54F} ${SL('X 美股消息速递', 'X US-Stock Feed')}` + `\n${line}\n${SL('— 来自', '— from')} ${t('app.name')}\n${shareLinkText()}`;
}

function buildTwitterXnewsText(url) {
  const rows = ((S.xnews && S.xnews.data) || []).slice(0, 3);
  const line = rows.map(r => "· " + r.name + ": " + String(r.text || "").replace(/\s+/g, " ").trim().slice(0, 48)).join("\n");
  return (SL('X 美股消息速递', 'X US-Stock Feed') + '\n' + line + '\n' + url).slice(0, 270);
}

async function generateXnewsShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const rows = ((S.xnews && S.xnews.data) || []).slice(0, 12);
  if (!rows.length) {
    preview.innerHTML = '<div class="share-img-empty">' + t('xnews.empty') + '</div>';
    S.shareCanvas = null;
    return;
  }
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  const W = 980, pad = 30, headerH = 150, footerH = 64;
  const canvas = document.createElement("canvas");
  const c0 = canvas.getContext("2d");
  c0.font = "13.5px " + fontStack;
  const wrap = (text, maxW) => {
    const words = String(text).replace(/\s+/g, " ").trim().split(" ");
    const lines = []; let cur = "";
    words.forEach(w => {
      const t2 = cur ? cur + " " + w : w;
      if (c0.measureText(t2).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t2;
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  };
  // 预排版定高
  const layout = rows.map(r => {
    const txt = String(r.text || "").replace(/https:\/\/t\.co\/[A-Za-z0-9]+/g, "").replace(/\s+/g, " ").trim();
    const lines = wrap(txt, W - pad * 2 - 64);
    return { r, lines, h: 46 + lines.length * 20 + 16 };
  });
  const H = headerH + layout.reduce((a, x) => a + x.h + 2, 0) + footerH;
  canvas.width = W * 2; canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext("2d"));
  ctx.scale(2, 2);
  ctx.textBaseline = "alphabetic";
  // 华尔街 X 资讯简报底图 + 黑金报头
  drawWsPaperBg(ctx, W, H, headerH, 'WALL STREET SOCIAL WIRE');
  const avatarSize = 64, avatarX = pad + 10, avatarY = (headerH - avatarSize) / 2;
  const avatarImg = await loadShareImg("/avatar-share.jpg", 3000);
  if (avatarImg) {
    ctx.save(); ctx.beginPath(); ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize); ctx.restore();
  } else {
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 31px ${fontStack}`;
  ctx.fillText(SL('X 美股消息速递', 'X US-Stock Feed'), avatarX + avatarSize + 24, avatarY + 30);
  ctx.font = `14px ${fontStack}`;
  ctx.globalAlpha = 0.78;
  ctx.fillText(SL('知名博主 · 交易员 · 快讯账号', 'Bloggers · traders · news wires'), avatarX + avatarSize + 24, avatarY + 56);
  ctx.globalAlpha = 1;
  const badgeW = 150, badgeH = 34, badgeX = W - pad - 10 - badgeW, badgeY = avatarY + 15;
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 17); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 13px ${fontStack}`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText('X FEED \u00B7 ' + ((S.xnews && S.xnews.data) || []).length, badgeX + badgeW / 2, badgeY + badgeH / 2);
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  // 正文行
  let y = headerH + 16;
  const hues = [212, 268, 340, 24, 152, 200];
  layout.forEach((it, i) => {
    const r = it.r;
    const hue = hues[i % hues.length];
    ctx.fillStyle = `hsl(${hue} 60% 52%)`;
    ctx.beginPath(); ctx.arc(pad + 22, y + 20, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 16px ${fontStack}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(r.name || r.handle || "?").slice(0, 1).toUpperCase(), pad + 22, y + 21);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#0f172a";
    ctx.font = `bold 15px ${fontStack}`;
    ctx.fillText(String(r.name || "").slice(0, 26), pad + 52, y + 16);
    ctx.fillStyle = "#94a3b8";
    ctx.font = `12.5px ${fontStack}`;
    ctx.fillText("@" + r.handle + "  \u00B7  " + xAgo(r.ms), pad + 52, y + 34);
    ctx.fillStyle = "#1e293b";
    ctx.font = `13.5px ${fontStack}`;
    it.lines.forEach((ln, k) => ctx.fillText(ln, pad + 52, y + 56 + k * 20));
    y += it.h + 2;
    if (i < layout.length - 1) {
      ctx.strokeStyle = "rgba(148,163,184,0.22)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
      y += 2;
    }
  });
  // 页脚
  ctx.fillStyle = "rgba(15,23,42,0.08)";
  ctx.fillRect(0, H - footerH, W, 1);
  ctx.fillStyle = "#64748b";
  ctx.font = `12.5px ${fontStack}`;
  ctx.fillText('財報小動作 \u00B7 ' + t('app.name'), pad, H - footerH / 2 + 4);
  const link = shareLinkText();
  ctx.textAlign = "right";
  ctx.fillText(link, W - pad, H - footerH / 2 + 4);
  ctx.textAlign = "left";
  const finish = () => {
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.borderRadius = '16px';
    canvas.style.boxShadow = '0 8px 30px rgba(15,23,42,.18)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  };
  finish();
}

/* ---- 市场消息分享文本 ---- */
function buildNewsShareText() {
  const n = S.shareNews || {};
  const title = tw(n.title || '');
  const summary = tw((n.summary || '').replace(/^【[^】]+】/, '').trim());
  const source = n.source ? ` · ${tw(n.source)}` : '';
  const time = n.time ? n.time.slice(5, 16) : '';
  let text = `📰 ${title}`;
  if (summary && summary !== title) text += `\n${summary}`;
  if (time || source) text += `\n${[time, source].filter(Boolean).join(' ')}`;
  text += `\n${SL('— 来自', '— from')} ${t('app.name')}\n${shareLinkText()}`;
  return text;
}

function generateKlShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  try {
  // 专业财经海报字体栈：告别 Consolas 代码字体，改用金融数字体 (Oswald/DIN/Inter) + 华尔街报头衬线 (Playfair) + 思源黑体
  const fontStack = '"Inter", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", -apple-system, sans-serif';
  const numStack  = '"Oswald", "DIN Alternate", "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const mastStack = '"Playfair Display", Georgia, "Times New Roman", serif';
  const k = S.shareKl || {};
  const code = k.code || '—';
  const bare = String(code).replace(/^(sh|sz|bj|hk|us|idx_|hf_|nf_|fx_)/i, '').toUpperCase();
  const rawName = k.name || code;
  const name = (((window.__lang || 'zh-CN') === 'en') && /[\u4e00-\u9fff]/.test(rawName)) ? (bare || rawName) : tw(rawName);
  const sym = k.currency === 'USD' ? '$' : (k.currency === 'HKD' ? 'HK$' : '¥');
  const fmtMoney = v => {
    if (v == null || v === '' || isNaN(Number(v))) return '—';
    const n = Number(v);
    const dec = Math.abs(n) < 10 ? 3 : 2;
    return sym + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };
  const price = fmtMoney(k.price);
  const up = (k.change != null && Number(k.change) >= 0);
  const pctStr = (k.changePct != null) ? fmtSigned(k.changePct, 2) + '%' : '—';
  const changeStr = (k.change != null)
    ? `${Number(k.change) >= 0 ? '+' : ''}${Number(k.change).toFixed(2)}   ${pctStr}`
    : '—';
  const tag = bare || '—';
  const mktBadge = (k.currency === 'USD' ? 'US' : (k.currency === 'HKD' ? 'HK' : 'CN'));
  const accent = up ? '#d93025' : '#0b8a5f';
  const gold = '#c8942f';

  // 自适应画布主题：浅色/奶油盘面配「华尔街日报象牙白研报风」，深色盘面配「彭博黑金终端风」，不再黑白割裂
  const lightChart = !isDark();
  const P = lightChart ? {
    cardBg: '#ffffff', cardBorder: '#e2d9c5', subText: '#645c4c', mainText: '#111418',
    ohlcBg: '#ffffff', ohlcBorder: '#e2d9c5', chartBorder: '#d8ceb8', paneGapCol: '#e5dcc8',
    badgeBg: 'rgba(200,148,47,0.12)', badgeBorder: 'rgba(200,148,47,0.45)', badgeTxt: '#926410',
    liveBg: '#f6f2e8', liveBorder: '#dfd6c2', liveTxt: '#474035',
    footLine: 'rgba(169,117,26,0.28)', footName: '#111418', footQuote: '#5a5244', footDisc: '#8a8070'
  } : {
    cardBg: '#101724', cardBorder: '#1f2b3f', subText: '#8b9bb4', mainText: '#f8fafc',
    ohlcBg: '#101724', ohlcBorder: '#1f2b3f', chartBorder: '#26334a', paneGapCol: '#2a2e39',
    badgeBg: 'rgba(212,160,58,0.14)', badgeBorder: 'rgba(212,160,58,0.42)', badgeTxt: '#f0c96b',
    liveBg: 'rgba(255,255,255,0.05)', liveBorder: '#26344d', liveTxt: '#cbd5e1',
    footLine: 'rgba(212,160,58,0.26)', footName: '#f8fafc', footQuote: '#94a3b8', footDisc: '#64748b'
  };

  const W = 940, pad = 34;
  const mastH = 52;
  const headH = 118;
  const gap = 16;
  const ohlcH = 74;
  const footerH = 74;

  // 截取所有可见 pane（主图 + 成交量 + RSI）
  const shotW = W - pad * 2;
  const paneGap = 2;
  const paneShots = [];
  let shotH = 0;
  try {
    if (typeof TV !== 'undefined' && TV && TV.main && typeof TV.main.takeScreenshot === 'function') {
      const panes = [
        { chart: TV.main, weight: 3.2 },
        { chart: TV.vol, weight: 1.0 },
      ];
      const showRsi = TV.rsi && !$('#tvRsi').hidden;
      if (showRsi) panes.push({ chart: TV.rsi, weight: 1.0 });
      panes.forEach(p => {
        if (!p.chart || typeof p.chart.takeScreenshot !== 'function') return;
        const c = p.chart.takeScreenshot();
        if (!c || !c.width) return;
        const scale = shotW / c.width;
        paneShots.push({ canvas: c, scale, h: c.height * scale, weight: p.weight });
      });
    }
  } catch (e) {}

  if (paneShots.length) {
    const totalWeight = paneShots.reduce((s, p) => s + p.weight, 0);
    const baseH = Math.max(390, Math.min(540, paneShots.reduce((s, p) => s + p.h, 0)));
    paneShots.forEach(p => { p.drawH = baseH * (p.weight / totalWeight); });
    shotH = paneShots.reduce((s, p) => s + p.drawH, 0) + (paneShots.length - 1) * paneGap;
  } else {
    shotH = 340;
  }

  const H = mastH + gap + headH + gap + shotH + gap + ohlcH + gap + footerH + 14;

  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));
  ctx.scale(2, 2);

  function drawAll() {
    // 1. 背景（浅色盘面用华尔街象牙研报纸 + 黑金报头；深色盘面用彭博黑金底图）
    if (lightChart) {
      drawWsPaperBg(ctx, W, H, mastH, '');
    } else {
      drawWsDarkBg(ctx, W, H, accent);
      ctx.fillStyle = '#0c121e';
      ctx.fillRect(0, 3, W, mastH - 3);
      ctx.fillStyle = 'rgba(212,160,58,0.45)';
      ctx.fillRect(0, mastH - 1.5, W, 1.5);
    }

    // 2. 华尔街报头栏（Playfair Display 衬线英文报头 + 现代数字时间）
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0c96b';
    ctx.font = `800 15px ${mastStack}`;
    ctx.fillText('WALL STREET MARKET BRIEF', pad, mastH / 2 + 1);

    const period = (k.period || '1D').toUpperCase();
    const nowStr = new Date().toLocaleString('zh-CN', { hour12: false }).slice(0, 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 12.5px ${fontStack}`;
    ctx.fillText(`${period}  ·  ${nowStr}`, W - pad, mastH / 2 + 1);

    // 3. 标的报价卡（华尔街投研排版：左中文名 + 徽章，右大号金融数字体报价 + 涨跌条）
    const cardX = pad, cardY = mastH + gap, cardW = W - pad * 2, cardH = headH;
    ctx.fillStyle = P.cardBg;
    roundRect(ctx, cardX, cardY, cardW, cardH, 8);
    ctx.fill();
    ctx.strokeStyle = P.cardBorder;
    ctx.lineWidth = 1; ctx.stroke();

    // 左侧金色竖条
    ctx.fillStyle = gold;
    roundRect(ctx, cardX + 16, cardY + 20, 4, cardH - 40, 2);
    ctx.fill();

    // 左栏：标的中文名
    const leftX = cardX + 32;
    const nameMaxW = cardW - 350;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.mainText;
    ctx.font = `800 30px ${fontStack}`;
    ctx.fillText(truncateText(ctx, name, nameMaxW), leftX, cardY + 52);

    // 代码徽章（Inter 现代黑体，告别带斜线 0 的 Consolas）
    ctx.font = `700 13px ${fontStack}`;
    const pillTxt = `${tag} · ${mktBadge}`;
    const pillW = ctx.measureText(pillTxt).width + 22;
    const pillY = cardY + 70;
    roundRect(ctx, leftX, pillY, pillW, 26, 4);
    ctx.fillStyle = P.badgeBg; ctx.fill();
    ctx.strokeStyle = P.badgeBorder; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = P.badgeTxt;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pillTxt, leftX + pillW / 2, pillY + 13);

    // 周期 LIVE 胶囊
    const pdX = leftX + pillW + 10;
    ctx.font = `700 12px ${fontStack}`;
    const pdW = ctx.measureText(period + ' LIVE').width + 24;
    roundRect(ctx, pdX, pillY, pdW, 26, 4);
    ctx.fillStyle = P.liveBg; ctx.fill();
    ctx.strokeStyle = P.liveBorder; ctx.stroke();
    ctx.beginPath();
    ctx.arc(pdX + 11, pillY + 13, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = accent; ctx.fill();
    ctx.fillStyle = P.liveTxt;
    ctx.textAlign = 'left';
    ctx.fillText(period + ' LIVE', pdX + 19, pillY + 13.5);

    // 右栏：大号高瘦财经数字体报价（Oswald / DIN Alternate）
    const rightX = cardX + cardW - 22;
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.mainText;
    ctx.font = `700 44px ${numStack}`;
    ctx.fillText(price, rightX, cardY + 58);

    if (changeStr !== '—') {
      ctx.font = `700 15px ${numStack}`;
      const cbW = ctx.measureText(changeStr).width + 28;
      const cbH = 28;
      const cbX = rightX - cbW;
      const cbY = cardY + 70;
      roundRect(ctx, cbX, cbY, cbW, cbH, 4);
      ctx.fillStyle = accent; ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(changeStr, cbX + cbW / 2, cbY + cbH / 2 + 0.5);
    }

    // 4. K 线图表画框
    const shotY = cardY + cardH + gap;
    ctx.fillStyle = lightChart ? '#fffcf2' : '#131722';
    roundRect(ctx, pad, shotY, shotW, shotH, 8);
    ctx.fill();
    ctx.strokeStyle = P.chartBorder;
    ctx.lineWidth = 1; ctx.stroke();

    if (paneShots.length) {
      ctx.save();
      roundRect(ctx, pad + 1, shotY + 1, shotW - 2, shotH - 2, 7);
      ctx.clip();
      let py = shotY + 1;
      paneShots.forEach((p, i) => {
        if (i > 0) {
          ctx.fillStyle = P.paneGapCol;
          ctx.fillRect(pad + 1, py, shotW - 2, paneGap);
          py += paneGap;
        }
        ctx.drawImage(p.canvas, pad + 1, py, shotW - 2, p.drawH);
        py += p.drawH;
      });
      ctx.restore();
    } else {
      ctx.fillStyle = P.subText;
      ctx.font = `14px ${fontStack}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('（当前 K 线图）', W / 2, shotY + shotH / 2);
    }

    // 5. 四联 OHLC 机构关键指标卡（Oswald 金融数字体 + 干练中英文小标）
    const ohlcY = shotY + shotH + gap;
    const ohlc = [
      { en: 'OPEN', l: t('th.open', '今开'), v: fmtMoney(k.open) },
      { en: 'HIGH', l: t('th.high', '最高'), v: fmtMoney(k.high) },
      { en: 'LOW',  l: t('th.low',  '最低'), v: fmtMoney(k.low) },
      { en: 'PREV', l: t('th.preClose', '昨收'), v: fmtMoney(k.preClose) },
    ];
    const ohlcW = (shotW - 30) / 4;
    ohlc.forEach((c, i) => {
      const cx = pad + i * (ohlcW + 10);
      ctx.fillStyle = P.ohlcBg;
      roundRect(ctx, cx, ohlcY, ohlcW, ohlcH, 6);
      ctx.fill();
      ctx.strokeStyle = P.ohlcBorder;
      ctx.lineWidth = 1; ctx.stroke();

      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = P.subText;
      ctx.font = `700 11px ${fontStack}`;
      ctx.fillText(`${c.en}  ${c.l}`, cx + 14, ohlcY + 24);
      ctx.fillStyle = P.mainText;
      ctx.font = `600 24px ${numStack}`;
      ctx.fillText(c.v, cx + 14, ohlcY + 56);
    });

    // 6. 底部华尔街署名与格言栏（严格测宽，杜绝文字紧贴）
    const footY = ohlcY + ohlcH + gap;
    ctx.strokeStyle = P.footLine;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad, footY); ctx.lineTo(W - pad, footY); ctx.stroke();

    const avatarSize = 46;
    const avatarX = pad;
    const avatarY = footY + 14;
    drawAvatarPlaceholder(ctx, avatarX, avatarY, avatarSize, fontStack);

    const byX = avatarX + avatarSize + 14;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.footName;
    ctx.font = `700 16px ${fontStack}`;
    const byName = 'By 財報小動作';
    ctx.fillText(byName, byX, avatarY + 20);
    const byW = ctx.measureText(byName).width;
    ctx.fillStyle = gold;
    ctx.font = `700 12px ${fontStack}`;
    ctx.fillText('·  看盘STOCKS', byX + byW + 10, avatarY + 20);

    const quoteText = tw(randomShareQuote());
    ctx.font = `13px ${fontStack}`;
    ctx.fillStyle = P.footQuote;
    ctx.fillText(truncateText(ctx, quoteText, shotW - 320), byX, avatarY + 42);

    ctx.textAlign = 'right';
    ctx.fillStyle = P.footDisc;
    ctx.font = `11.5px ${fontStack}`;
    ctx.fillText('数据来自实时行情 · 仅供参考，不构成投资建议', W - pad, avatarY + 42);

    loadShareImg('/avatar-share.jpg', 3000).then(img => {
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 2, 0, Math.PI * 2);
        ctx.fillStyle = gold; ctx.fill();
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        ctx.closePath(); ctx.clip();
        ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
        ctx.restore();
      }
      finalize();
    });
  }

  let klFinalized = false;
  function finalize() {
    if (klFinalized) return;
    klFinalized = true;
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.borderRadius = '10px';
    canvas.style.boxShadow = '0 16px 48px rgba(0,0,0,.35), 0 0 0 1px rgba(200,148,47,.25)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  }

  drawAll();
  setTimeout(() => { if (!klFinalized) finalize(); }, 4500);
  } catch (err) {
    console.error('generateKlShareImage error:', err);
    preview.innerHTML = '<div class="share-img-loading" style="color:#ef4444">' + SL('生成失败：', 'Generation failed: ') + (err && err.message ? err.message : SL('未知错误', 'Unknown error')) + '</div>';
  }
}


async function generateNewsShareImage() {
  const preview = $('#shareImagePreview');
  preview.innerHTML = '<div class="share-img-loading">' + t('share.gen.loading') + '</div>';
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  const n = S.shareNews || {};
  const title = tw(n.title || '');
  const summary = tw((n.summary || '').replace(/^【[^】]+】/, '').trim());
  const source = tw(n.source || t('app.name'));
  const time = n.time ? n.time.slice(5, 16) : '';

  const W = 900, pad = 44, headerH = 152, footerH = 110;
  const cardPad = 42;

  // 预创建 canvas 以测量文本高度
  const measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = `bold 38px ${fontStack}`;
  const titleLines = wrapTextLines(measureCtx, title, W - pad * 2 - cardPad * 2, 38, 7);
  measureCtx.font = `17px ${fontStack}`;
  const summaryLines = summary
    ? wrapTextLines(measureCtx, summary, W - pad * 2 - cardPad * 2, 17, 14)
    : [];

  const lineGapTitle = 14, lineGapSum = 11;
  const titleBlockH = titleLines.length * 38 + (titleLines.length - 1) * lineGapTitle;
  const summaryBlockH = summaryLines.length ? (summaryLines.length * 17 + (summaryLines.length - 1) * lineGapSum + 28) : 0;
  const metaH = 32;
  const badgeH = 30;
  const cardH = cardPad * 2 + badgeH + 20 + titleBlockH + summaryBlockH + metaH;
  const H = headerH + cardH + footerH + 52;

  const canvas = document.createElement('canvas');
  canvas.width = W * 2; canvas.height = H * 2;
  const ctx = l10nCtx(canvas.getContext('2d'));   // 文案按当前语言自动翻译（英文界面出英文图）
  ctx.scale(2, 2);

  // ---------- 华尔街黑金突发资讯底图 + 报头 ----------
  drawWsDarkBg(ctx, W, H, '#d4a03a');
  drawKlineSilhouette(ctx, W, H);

  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, '#0a0f18');
  headerGrad.addColorStop(0.55, '#121b2d');
  headerGrad.addColorStop(1, '#0c1320');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 3, W, headerH - 3);

  ctx.strokeStyle = 'rgba(212,160,58,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, headerH - 1);
  ctx.lineTo(W, headerH - 1);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = '#d4a03a';
  ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
  ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  ctx.fillText('WALL STREET BREAKING WIRE', W - pad, 14);
  ctx.restore();

  const avatarSize = 76, avatarX = pad, avatarY = (headerH - avatarSize) / 2, ringW = 4;
  drawAvatarPlaceholder(ctx, avatarX, avatarY, avatarSize, fontStack);

  // 标题
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${fontStack}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t('share.title.news', '分享消息'), avatarX + avatarSize + 26, avatarY + 28);

  // By 財報小動作 — 加圆角边框
  const byText = 'By 財報小動作';
  ctx.font = `bold 15px ${fontStack}`;
  const byW = ctx.measureText(byText).width + 18;
  const byH = 26;
  const byX = avatarX + avatarSize + 26;
  const byY = avatarY + 56;
  roundRect(ctx, byX - 9, byY - 18, byW, byH, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(byText, byX, byY);

  // 随机投资名言 — 粗黑字体
  const quoteText = tw(randomShareQuote());
  ctx.font = `bold 12px ${fontStack}`;
  ctx.globalAlpha = 0.92;
  const qMaxW = W - pad - byX - 26;
  const qDraw = truncateText(ctx, quoteText, qMaxW);
  ctx.fillText(qDraw, byX, byY + 24);
  ctx.globalAlpha = 1;

  // 右上角英文装饰标签
  ctx.save();
  ctx.translate(W - pad - 110, avatarY + 26);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 0, 0, 110, 32, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.80)';
  ctx.font = `bold 12px ${fontStack}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('MARKET NEWS', 55, 16);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.restore();

  // ---------- 新闻卡片 ----------
  const cardY = headerH + 30;
  const cardW = W - pad * 2;

  // 卡片阴影
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = 'rgba(23,31,51,0.62)';
  roundRect(ctx, pad, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // 卡片高光边框
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = 1;
  roundRect(ctx, pad, cardY, cardW, cardH, 24);
  ctx.stroke();

  // 卡片顶部渐变条
  const cardTopGrad = ctx.createLinearGradient(pad, cardY, pad + cardW, cardY);
  cardTopGrad.addColorStop(0, 'rgba(59,130,246,0.45)');
  cardTopGrad.addColorStop(0.5, 'rgba(139,92,246,0.25)');
  cardTopGrad.addColorStop(1, 'rgba(59,130,246,0)');
  ctx.fillStyle = cardTopGrad;
  roundRect(ctx, pad, cardY, cardW, 4, { tl: 24, tr: 24, bl: 0, br: 0 });
  ctx.fill();

  let y = cardY + cardPad;

  // 重要 / 来源 badge
  const badge = n.important ? t('news.filter.important', '重要') : source;
  const badgeColor = n.important ? '#ff4d6d' : '#60a5fa';
  const badgeBg = n.important ? 'rgba(255,77,109,0.15)' : 'rgba(96,165,250,0.14)';
  ctx.font = `bold 13px ${fontStack}`;
  const badgeW = ctx.measureText(badge).width + 26;
  ctx.fillStyle = badgeBg;
  roundRect(ctx, pad + cardPad, y, badgeW, badgeH, 15);
  ctx.fill();
  // badge 微光
  ctx.strokeStyle = badgeColor;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  roundRect(ctx, pad + cardPad, y, badgeW, badgeH, 15);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = badgeColor;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(badge, pad + cardPad + badgeW / 2, y + badgeH / 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  y += badgeH + 22;

  // 标题
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold 38px ${fontStack}`;
  titleLines.forEach(line => {
    ctx.fillText(line, pad + cardPad, y + 30);
    y += 38 + lineGapTitle;
  });

  // 摘要
  if (summaryLines.length) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `17px ${fontStack}`;
    summaryLines.forEach(line => {
      ctx.fillText(line, pad + cardPad, y + 14);
      y += 17 + lineGapSum;
    });
    y += 18;
  }

  // 时间 + 来源
  ctx.fillStyle = '#64748b';
  ctx.font = `14px ${fontStack}`;
  const metaParts = [time, source].filter(Boolean);
  ctx.fillText(metaParts.join(' · '), pad + cardPad, y + 20);

  // 卡片右下角迷你 K 线装饰
  drawMiniKlines(ctx, W - pad - 140, cardY + cardH - 70, 120, 46);

  // ---------- 底部 ----------
  const footerY = cardY + cardH + 34;

  // 底部分隔线
  const sepGrad = ctx.createLinearGradient(pad, footerY, W - pad, footerY);
  sepGrad.addColorStop(0, 'rgba(148,163,184,0)');
  sepGrad.addColorStop(0.5, 'rgba(148,163,184,0.18)');
  sepGrad.addColorStop(1, 'rgba(148,163,184,0)');
  ctx.strokeStyle = sepGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, footerY);
  ctx.lineTo(W - pad, footerY);
  ctx.stroke();

  const fullLink = buildShareLink();
  const shortLink = fullLink.replace(/^https?:\/\//, '').replace(/\/$/, '');

  // 左侧：免责声明 + 品牌
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `12px ${fontStack}`;
  ctx.fillText(t('tip.dataDisclaimer', '数据来自实时行情 · 仅供参考，不构成投资建议'), pad, footerY + 28);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText('By 財報小動作 · 看盘STOCKS', pad, footerY + 52);

  // 右侧：链接提示 + 真实可扫码二维码
  const qrSize = 64, qrX = W - pad - qrSize, qrY = footerY + 4;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `12px ${fontStack}`;
  ctx.fillText(t('share.scanHint', '扫码或访问链接查看'), qrX - 14, footerY + 28);
  ctx.fillStyle = '#f0c96b';
  ctx.font = `bold 14px ${fontStack}`;
  ctx.fillText(truncateText(ctx, shortLink, 380), qrX - 14, footerY + 52);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#ffffff';
  roundRect(ctx, qrX, qrY, qrSize, qrSize, 6);
  ctx.fill();
  const qrImg = await loadShareImg('/api/qr?data=' + encodeURIComponent(fullLink), 3500);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX + 3, qrY + 3, qrSize - 6, qrSize - 6);
  }

  // ---------- 辅助函数 ----------
  function wrapTextLines(context, text, maxWidth, fontSize, maxLines) {
    const lines = [];
    if (!text) return lines;
    const paragraphs = String(text).split('\n');
    context.font = `bold ${fontSize}px ${fontStack}`;
    for (const para of paragraphs) {
      let current = '';
      for (const ch of para) {
        const test = current + ch;
        if (context.measureText(test).width > maxWidth && current) {
          lines.push(current);
          current = ch;
          if (lines.length >= maxLines) return lines;
        } else {
          current = test;
        }
      }
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) return lines;
      }
    }
    const last = lines[lines.length - 1];
    if (last && String(text).replace(/\n/g, '').length > lines.join('').length) {
      while (last.length > 1 && context.measureText(last + '…').width > maxWidth) {
        lines[lines.length - 1] = last.slice(0, -1);
      }
      if (!lines[lines.length - 1].endsWith('…')) lines[lines.length - 1] += '…';
    }
    return lines;
  }

  // 背景 K 线剪影：半透明、细长、营造金融氛围
  function drawKlineSilhouette(c, w, h) {
    const seed = 0x9e3779b9;
    let rng = seed;
    const rand = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 0xffffffff; };
    const bars = 70;
    const areaY = headerH + 20;
    const areaH = H - footerH - headerH - 20;
    const barW = 5, gap = (w - pad * 2) / bars;
    let price = areaY + areaH * 0.55;
    c.save();
    c.globalAlpha = 0.08;
    for (let i = 0; i < bars; i++) {
      const x = pad + i * gap + gap / 2;
      const change = (rand() - 0.48) * areaH * 0.18;
      const open = price;
      const close = price + change;
      price = Math.max(areaY + areaH * 0.15, Math.min(areaY + areaH * 0.85, close));
      const high = Math.max(open, close) + rand() * areaH * 0.08;
      const low = Math.min(open, close) - rand() * areaH * 0.08;
      const up = close >= open;
      c.fillStyle = up ? '#ff4d6d' : '#22c55e';
      c.strokeStyle = up ? '#ff4d6d' : '#22c55e';
      // 影线
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, high);
      c.lineTo(x, low);
      c.stroke();
      // 实体
      c.fillRect(x - barW / 2, Math.min(open, close), barW, Math.max(2, Math.abs(close - open)));
    }
    c.restore();
  }

  // 卡片右下角迷你 K 线
  function drawMiniKlines(c, x0, y0, w, h) {
    const bars = 18;
    const gap = w / bars;
    const barW = Math.max(2, gap * 0.55);
    let price = y0 + h * 0.55;
    c.save();
    c.globalAlpha = 0.55;
    for (let i = 0; i < bars; i++) {
      const x = x0 + i * gap + gap / 2;
      const change = ((Math.sin(i * 0.9) + Math.cos(i * 1.7)) * 0.5 + (Math.random() - 0.45)) * h * 0.22;
      const open = price;
      const close = Math.max(y0 + h * 0.15, Math.min(y0 + h * 0.85, price + change));
      price = close;
      const high = Math.max(open, close) - h * 0.05;
      const low = Math.min(open, close) + h * 0.05;
      const up = close <= open; // 屏幕坐标：越小越靠上，故 close <= open 为涨
      c.fillStyle = up ? '#ff4d6d' : '#22c55e';
      c.strokeStyle = up ? '#ff4d6d' : '#22c55e';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, high);
      c.lineTo(x, low);
      c.stroke();
      c.fillRect(x - barW / 2, Math.min(open, close), barW, Math.max(2, Math.abs(close - open)));
    }
    c.restore();
  }

  function finalize() {
    canvas.style.width = '100%';
    canvas.style.maxWidth = '420px';
    canvas.style.borderRadius = '20px';
    canvas.style.boxShadow = '0 20px 60px rgba(0,0,0,.45)';
    preview.innerHTML = '';
    preview.appendChild(canvas);
    S.shareCanvas = canvas;
  }

  // 头像加载带超时兜底：卡住时直接出图，避免永远停在“正在生成图片…”
  loadShareImg('/avatar-share.jpg', 3000).then(img => {
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + ringW, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath(); ctx.clip();
      ctx.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    }
    finalize();
  });
}

// ============================================================
// 华尔街机构级财经海报统一底图系统（全站所有分享图共用）
// 1. drawWsPaperBg：华尔街日报/FT 暖象牙研报纸 + 黑金报头 + 顶部金线
// 2. drawWsDarkBg：华尔街深空黑金终端底图（K线 / 突发快讯专用）
// ============================================================
function drawWsPaperBg(ctx, W, H, headerH, editionLabel) {
  ctx.save();
  // 1. 象牙白金融研报纸底色
  const paper = ctx.createLinearGradient(0, headerH, 0, H);
  paper.addColorStop(0, '#f9f6ef');
  paper.addColorStop(1, '#f1ece0');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  // 极淡账本细线质感
  ctx.strokeStyle = 'rgba(169, 138, 80, 0.06)';
  ctx.lineWidth = 1;
  for (let gy = headerH + 36; gy < H; gy += 36) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  // 2. 黑金机构报头（Obsidian + Gold Masthead）
  const hd = ctx.createLinearGradient(0, 0, W, headerH);
  hd.addColorStop(0, '#090d16');
  hd.addColorStop(0.55, '#121b2d');
  hd.addColorStop(1, '#0b111d');
  ctx.fillStyle = hd;
  ctx.fillRect(0, 0, W, headerH);

  // 报头微弱金线 K 线水印
  drawGhostKline(ctx, W, headerH, {
    top: 28, bottom: headerH - 14, padX: 36, bars: 44,
    alpha: 0.09, up: '#d4a03a', down: '#94a3b8', lineOnly: false
  });

  // 顶部 3.5px 华尔街流金饰条
  const goldBar = ctx.createLinearGradient(0, 0, W, 0);
  goldBar.addColorStop(0, '#a9751a');
  goldBar.addColorStop(0.5, '#f0c96b');
  goldBar.addColorStop(1, '#a9751a');
  ctx.fillStyle = goldBar;
  ctx.fillRect(0, 0, W, 3.5);

  // 报头底部 1.5px 细金分割线
  ctx.fillStyle = 'rgba(212, 160, 58, 0.55)';
  ctx.fillRect(0, headerH - 1.5, W, 1.5);

  // 右上角英文期刊标头（Playfair Display 华尔街报头衬线，告别 Consolas）
  if (editionLabel) {
    ctx.fillStyle = 'rgba(240, 201, 107, 0.92)';
    ctx.font = '700 12.5px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(editionLabel, W - 36, 14);
  }
  ctx.restore();
}

function drawWsDarkBg(ctx, W, H, accentColor) {
  ctx.save();
  // 深空黑金终端渐变底
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#080c14');
  bg.addColorStop(0.5, '#0c121e');
  bg.addColorStop(1, '#070a11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 右上微弱径向氛围光
  const glow = ctx.createRadialGradient(W * 0.84, 30, 20, W * 0.84, 30, 460);
  glow.addColorStop(0, accentColor === '#089981' ? 'rgba(8,153,129,0.14)' : (accentColor === '#f23645' ? 'rgba(242,54,69,0.14)' : 'rgba(212,160,58,0.14)'));
  glow.addColorStop(1, 'rgba(8,12,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, Math.min(H, 420));

  // 终端坐标细网格
  ctx.strokeStyle = 'rgba(212,160,58,0.032)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
  for (let gy = 0; gy <= H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

  // 顶部 3px 流金饰条
  const goldBar = ctx.createLinearGradient(0, 0, W, 0);
  goldBar.addColorStop(0, '#a9751a');
  goldBar.addColorStop(0.5, '#f0c96b');
  goldBar.addColorStop(1, '#a9751a');
  ctx.fillStyle = goldBar;
  ctx.fillRect(0, 0, W, 3);
  ctx.restore();
}

// 幻影 K 线水印：半透明、细长蜡烛，营造金融氛围（浅/深色背景通用）
function drawGhostKline(c, w, h, opt = {}) {
  const {
    top = 0, bottom = h, padX = 40, bars = 64,
    alpha = 0.08, up = '#ff4d6d', down = '#22c55e', lineOnly = false,
    seed = 0x9e3779b9
  } = opt;
  let rng = (seed >>> 0) ^ Math.floor((w * 31 + h) * 13);
  const rand = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 0xffffffff; };
  const areaY = top;
  const areaH = Math.max(40, bottom - top);
  const gap = (w - padX * 2) / bars;
  const barW = Math.max(2, gap * 0.5);
  let price = areaY + areaH * 0.55;
  c.save();
  c.globalAlpha = alpha;
  for (let i = 0; i < bars; i++) {
    const x = padX + i * gap + gap / 2;
    const change = (rand() - 0.48) * areaH * 0.20;
    const open = price;
    const close = price + change;
    price = Math.max(areaY + areaH * 0.12, Math.min(areaY + areaH * 0.88, close));
    const high = Math.max(open, close) + rand() * areaH * 0.07;
    const low = Math.min(open, close) - rand() * areaH * 0.07;
    const isUp = close >= open;
    const col = isUp ? up : down;
    c.fillStyle = col;
    c.strokeStyle = col;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, high);
    c.lineTo(x, low);
    c.stroke();
    if (!lineOnly) c.fillRect(x - barW / 2, Math.min(open, close), barW, Math.max(2, Math.abs(close - open)));
  }
  c.restore();
}

function drawAvatarPlaceholder(ctx, x, y, size, fontStack) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2 + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 28px ${fontStack}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('财', x + size / 2, y + size / 2);
  ctx.restore();
}

// 圆角矩形（可分别控制四个角）
function roundRect(ctx, x, y, w, h, r) {
  const rad = typeof r === 'number' ? { tl: r, tr: r, br: r, bl: r } : r;
  const { tl = 0, tr = 0, br = 0, bl = 0 } = rad;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

// 按比例覆盖绘制图片（cover 模式，居中裁剪）
function drawCoverImage(ctx, img, W, H, alpha, blur) {
  if (!img || !img.width || !img.height) return;
  const imgRatio = img.width / img.height;
  const canvasRatio = W / H;
  let dw, dh, dx, dy;
  if (imgRatio > canvasRatio) {
    dh = H;
    dw = dh * imgRatio;
    dy = 0;
    dx = (W - dw) / 2;
  } else {
    dw = W;
    dh = dw / imgRatio;
    dx = 0;
    dy = (H - dh) / 2;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.filter = 'grayscale(25%) contrast(90%) brightness(85%)' + (blur ? ` blur(${blur}px)` : '');
  // blur 边缘会露底，往四边多画 6% 兜住
  const pad = blur ? Math.max(dw, dh) * 0.06 : 0;
  ctx.drawImage(img, dx - pad, dy - pad, dw + pad * 2, dh + pad * 2);
  ctx.filter = 'none';
  ctx.restore();
}

// 文本截断加省略号（所有分享图通用）
function truncateText(context, text, maxWidth) {
  if (!text) return '';
  let w = context.measureText(text).width;
  if (w <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && context.measureText(cut + '…').width > maxWidth) cut = cut.slice(0, -1);
  return cut + '…';
}

// 分享图文件名按当前上下文命名（原先任何页面都叫「美股财报_share.png」）
function shareImageFilename() {
  // 财报相关沿用旧命名，保持用户已有的整理习惯
  if (S.shareContext === 'earnres' || S.shareContext === 'earnres1' || S.view === 'earnings') {
    return `美股财报_${S.earningsDate || 'share'}`;
  }
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  let tail = '';
  if (S.view === 'commodity') tail = SL('大宗商品', 'Commodities');
  else if (S.shareContext === 'kline') tail = SL('K线', 'KLine');
  else if (S.shareContext === 'news' || S.view === 'news') tail = SL('市场消息', 'News');
  return tail ? `看盘软件_${tail}_${stamp}` : `看盘软件_${stamp}`;
}

function downloadShareImage() {
  const canvas = S.shareCanvas;
  if (!canvas) { showShareToast('请等待图片生成完成'); return; }
  const a = document.createElement('a');
  a.download = shareImageFilename() + '.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}

function copyShareImage() {
  const canvas = S.shareCanvas;
  if (!canvas) { showShareToast('请等待图片生成完成'); return; }
  if (!navigator.clipboard || !navigator.clipboard.write) {
    downloadShareImage();
    showShareToast('浏览器不支持复制图片，已自动下载');
    return;
  }
  canvas.toBlob(async blob => {
    if (!blob) {
      downloadShareImage();
      showShareToast('复制失败，已自动下载图片');
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showShareToast('图片已复制到剪贴板');
    } catch (err) {
      downloadShareImage();
      showShareToast('复制失败，已自动下载图片');
    }
  }, 'image/png');
}

function copyShareLink() {
  const ok = copyToClipboard(buildShareLink());
  showShareToast(ok ? '链接已复制' : '复制失败，请手动复制');
}

// 点击空白处关闭分享浮层
document.addEventListener('click', e => {
  const pop = $('#globalSharePop');
  if (!pop || pop.hidden) return;
  const btn = $('#globalShareBtn');
  const klBtn = $('#klShareBtn');
  if (pop.contains(e.target) || (btn && btn.contains(e.target)) || (klBtn && klBtn.contains(e.target))) return;
  // 统一走 closeGlobalShare，避免各上下文重置逻辑漏项（漏了会让下次分享标题/内容串味）
  closeGlobalShare();
});

function clearNewsSearch() {
  const input = $('#newsSearchInput');
  if (input) input.value = '';
  S.newsSearch = '';
  renderNews();
}

function renderNews() {
  // 一次性绑定搜索框事件（懒绑定）
  const searchInput = $('#newsSearchInput');
  if (searchInput && !searchInput._newsBound) {
    searchInput._newsBound = true;
    let timer = null;
    searchInput.addEventListener('input', e => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        S.newsSearch = e.target.value || '';
        renderNews();
      }, 180);
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') { S.newsSearch = ''; e.target.value = ''; renderNews(); }
    });
  }
  let list = S.news || [];
  if (S.newsFilter === 'important') {
    list = list.filter(x => x.important);
  }
  // 关键词搜索（标题 + 摘要 + 来源，繁简英都能匹配）
  const totalAfterFilter = list.length;
  const q = (S.newsSearch || '').trim().toLowerCase();
  let searched = list;
  if (q) {
    searched = list.filter(x => {
      const t1 = String(x.title || '').toLowerCase();
      const t2 = String(x.summary || '').toLowerCase();
      const t3 = String(x.source || '').toLowerCase();
      return t1.indexOf(q) >= 0 || t2.indexOf(q) >= 0 || t3.indexOf(q) >= 0;
    });
  }
  // 更新搜索计数和清除按钮
  const cnt = $('#newsSearchCount');
  const clr = $('#newsSearchClear');
  if (cnt) {
    if (q) cnt.textContent = t('news.search.count').replace('{n}', searched.length).replace('{t}', totalAfterFilter);
    else cnt.textContent = '';
  }
  if (clr) clr.hidden = !q;

  list = searched;
  // 空状态文案：搜索无结果时提示
  if (q && list.length === 0) {
    $('#newsEmpty').hidden = false;
    $('#newsEmpty').textContent = t('news.search.noResult').replace('{q}', S.newsSearch || '');
    const container = $('#newsList');
    container.innerHTML = '';
    return;
  }
  $('#newsEmpty').hidden = list.length > 0;
  $('#newsEmpty').textContent = S.newsFilter === 'important' ? t('news.empty.important') : t('news.empty');
  const container = $('#newsList');
  container.innerHTML = list.map((x, i) => {
    const time = x.time ? x.time.slice(5, 16) : '';
    const src = x.source || '';
    let sourceClass = '';
    if (src === '东财美股') sourceClass = 'us';
    else if (src === '美股财报') sourceClass = 'earnings';
    const source = src ? `<span class="news-source ${sourceClass}">${tw(src)}</span>` : '';
    const title = tw(x.title || '');
    const summary = x.summary ? tw(x.summary.replace(/^【[^】]+】/, '')) : '';
    const isEnglish = src === 'Nasdaq ETF';
    const transBtn = isEnglish ? `<button class="news-trans-btn" data-trans-idx="${i}" title="${t('news.translate')}">${t('news.translate')}</button>` : '';
    return `<div class="news-item ${x.important ? 'important' : ''}" data-news-idx="${i}">
      <div class="news-meta">
        <span class="news-time">${time}</span>
        ${source}
      </div>
      <div class="news-body">
        <div class="news-line">${title}</div>
        ${summary ? `<div class="news-summary">${summary}</div>` : ''}
      </div>
      <button class="news-share-btn" title="${t('news.share.one')}" data-news-idx="${i}">${t('news.share.btn')}</button>
      ${transBtn}
      <div class="news-translation" id="newsTrans${i}" hidden></div>
    </div>`;
  }).join('');
  container.querySelectorAll('.news-share-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openNewsShare(Number(btn.dataset.newsIdx));
    });
  });
  container.querySelectorAll('.news-trans-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      toggleNewsTranslation(Number(btn.dataset.transIdx), btn);
    });
  });
}

async function toggleNewsTranslation(idx, btn) {
  let list = S.news || [];
  if (S.newsFilter === 'important') list = list.filter(x => x.important);
  const item = list[idx];
  if (!item) return;
  const panel = $(`#newsTrans${idx}`);
  if (!panel) return;
  if (!panel.hidden) {
    panel.hidden = true;
    btn.textContent = t('news.translate');
    return;
  }
  panel.hidden = false;
  if (item._translated) {
    panel.innerHTML = item._translated;
    btn.textContent = t('news.hideTrans');
    return;
  }
  panel.innerHTML = '<span class="news-trans-loading">' + SL('正在翻译…', 'Translating…') + '</span>';
  try {
    const text = [item.title || '', item.summary || ''].join('\n').trim();
    const d = await api('/api/translate?text=' + encodeURIComponent(text));
    if (d && d.ok && d.text) {
      const parts = String(d.text).split('\n');
      const transTitle = tw(parts[0] || '');
      const transSummary = tw(parts.slice(1).join(' ').trim());
      item._translated = `${transTitle ? `<div class="news-trans-title">${transTitle}</div>` : ''}${transSummary ? `<div class="news-trans-summary">${transSummary}</div>` : ''}`;
      panel.innerHTML = item._translated;
      btn.textContent = t('news.hideTrans');
    } else {
      panel.innerHTML = '<span class="news-trans-err">' + SL('翻译失败，请重试', 'Translation failed, please retry') + '</span>';
    }
  } catch (e) {
    panel.innerHTML = '<span class="news-trans-err">' + SL('翻译失败', 'Translation failed') + '</span>';
  }
}

/* 行 DOM 复用池：code -> 该行各单元格的引用 */
const _rows = new Map();

function buildRow(code) {
  const tr = document.createElement('tr');
  tr.dataset.code = code;
  tr.innerHTML =
    '<td class="idx"></td>' +
    '<td class="name"><span class="nm-wrap"><span class="nm"></span><span class="cd"></span></span>' +
    '<span class="mk"></span><span class="mk pick" hidden>优选</span></td>' +
    '<td class="px"></td><td class="chg"></td>' +
    '<td class="pct"><span class="pct-pill"></span></td>' +
    '<td class="o"></td><td class="h"></td><td class="l"></td>' +
    '<td class="amp"></td><td class="vol"></td><td class="amt"></td><td class="ytd"></td><td class="mc"></td>' +
    '<td><button class="del" title="删除">✕</button></td>';
  const q = sel => tr.querySelector(sel);
  const r = {
    tr,
    no: q('td.idx'), nm: q('.nm'), cd: q('.cd'), mk: q('.name .mk'), pk: q('.mk.pick'),
    px: q('td.px'), chg: q('td.chg'), pill: q('td.pct .pct-pill'),
    o: q('td.o'), h: q('td.h'), l: q('td.l'),
    amp: q('td.amp'), vol: q('td.vol'), amt: q('td.amt'), ytd: q('td.ytd'), mc: q('td.mc'),
    del: q('.del')
  };
  q('.del').dataset.del = code;
  ensureRowIO();
  if (_rowIO) { tr._vis = true; _rowIO.observe(tr); }
  return r;
}

function updateRow(r, s, q, i) {
  const mk = s.market || 'a';
  const isEtf = isETF(s.code, s.name);
  const c = cls(q.changePct);

  setTxt(r.no, String(i + 1));
  const _lang = window.__lang || 'zh-CN';
  const _ck = s.name + '|' + _lang;
  if (s._nmCache !== _ck) { s._nmCache = _ck; s._twName = tw(s.name || s.code); }
  setTxt(r.nm, s._twName);
  setTxt(r.cd, (s.code || '').replace(/^(sh|sz|bj|hk|us)/, ''));
  setTxt(r.mk, MK_LABEL[mk] || mk);
  setTok(r.mk, 'mkt', mk);

  if (r.pk && !r.pk.hidden) r.pk.hidden = true;
  if (r.del) r.del.hidden = !!s.virtual;

  setTxt(r.px, fmtPrice(q.price, mk, s.code, s.name));       setTok(r.px, 'col', c);
  setTxt(r.chg, fmtSigned(q.change, isEtf ? 3 : 2)); setTok(r.chg, 'col', c);
  const _noPct = q.changePct === undefined || q.changePct === null;
  setTxt(r.pill, _noPct ? '—' : fmtSigned(q.changePct, 2) + '%');
  setTok(r.pill, 'col', c);
  setTok(r.pill, 'na', _noPct ? 'na' : '');   // 无数据时不显示胶囊底色，避免「空心按钮」观感
  setTxt(r.o, fmtPrice(q.open, mk, s.code, s.name));  setTok(r.o, 'col', cls(q.open - q.prevClose));
  setTxt(r.h, fmtPrice(q.high, mk, s.code, s.name));  setTok(r.h, 'col', cls(q.high - q.prevClose));
  setTxt(r.l, fmtPrice(q.low, mk, s.code, s.name));   setTok(r.l, 'col', cls(q.low - q.prevClose));
  setTxt(r.amp, q.amplitude === null || q.amplitude === undefined ? '—' : fmt(q.amplitude, 2) + '%');
  setTxt(r.vol, fmtVol(q.volume));
  setTxt(r.amt, fmtAmt(q.amount, q.currency));
  const ytdVal = q.ytd != null ? q.ytd : _calcYtd(s.code, q.price);
  setTxt(r.ytd, ytdVal != null ? fmtSigned(ytdVal, 2) + '%' : '—');
  setTok(r.ytd, 'col', cls(ytdVal));
  setTxt(r.mc, fmtMktCap(q.mktcap, q.currency, mk));

  r.tr.classList.toggle('active', S.cur === s.code);
  flash(r.px, s.code, q.price);
  // 大幅涨跌（≥5%）视觉增强
  const _pct = q.changePct;
  r.tr.classList.toggle('big-up', _pct != null && _pct >= 5);
  r.tr.classList.toggle('big-down', _pct != null && _pct <= -5);
}

// 指数 tab 分类卡片网格：按大洲分组，每只为一个卡片
const INDEX_GRID_GROUPS = [
  { title: '中国 A 股 / 港股', codes: ['sh000001','sh000016','sh000300','sh000688','sz399001','sz399005','sz399006','hkHSI','hkHSCEI'] },
  { title: '美股核心', codes: ['usINX','usIXIC','usDJI','usNDX','usIWM','usOEF','fx_DINIW'] },
  { title: '亚太', codes: ['idx_N225','idx_KOSPI','idx_TWII','idx_STI','idx_KLCI','idx_ASX200','idx_VN30','idx_SENSEX'] },
  { title: '欧洲', codes: ['idx_FTSE','idx_DAX','idx_CAC','idx_STOXX50E'] },
  { title: '美洲', codes: ['idx_TSX','idx_IBOV','idx_MXX','idx_MERVAL'] },
  { title: '非洲 / 中东', codes: ['idx_JSE'] }
];
const _indexGridEls = new Map();
function renderIndexGrid() {
  const container = $('#indexGrid');
  if (!container) return;
  // 首次构建 DOM
  if (!container.dataset.built) {
    container.innerHTML = '';
    INDEX_GRID_GROUPS.forEach(g => {
      const group = document.createElement('div');
      group.className = 'ig-group';
      group.dataset.group = g.title;
      const title = document.createElement('div');
      title.className = 'ig-title';
      title.textContent = g.title;
      const row = document.createElement('div');
      row.className = 'ig-row';
      g.codes.forEach(code => {
        const s = INDEX_TABLE_STOCKS.find(x => x.code === code);
        if (!s) return;
        const box = document.createElement('div');
        box.className = 'idx';
        box.dataset.code = code;
        box.dataset.kcode = s.kcode || '';
        box.innerHTML = '<div class="n"></div><div class="v"></div><div class="c"></div>';
        box.children[0].textContent = s.name;
        _indexGridEls.set(code, { box, n: box.children[0], v: box.children[1], c: box.children[2] });
        row.appendChild(box);
      });
      group.appendChild(title);
      group.appendChild(row);
      container.appendChild(group);
    });
    container.dataset.built = '1';
  }
  // 更新数值
  INDEX_TABLE_STOCKS.forEach(s => {
    const e = _indexGridEls.get(s.code);
    if (!e) return;
    const q = S.quotes[s.code];
    const pct = q ? q.changePct : null;
    const c = cls(pct);
    setTxt(e.v, q ? fmt(q.price, 2) : '—');
    setTok(e.v, 'col', c);
    setTxt(e.c, q ? fmtSigned(q.change, 2) + '  ' + fmtSigned(pct, 2) + '%' : '—');
    setTok(e.c, 'col', c);
    e.box.classList.toggle('active', S.cur === s.code);
    flash(e.box, 'idxgrid:' + s.code, q ? q.price : null);
  });
}

/* ---------------- 「大宗商品」tab：外盘 + 国内商品期货全品种 ----------------
   卡片复用「指数」tab 的 .ig-group / .ig-row / .idx 样式，保证观感一致；
   数值走 S.quotes（已在 refresh() 的轮询清单里），因此 3 秒自动跟着刷新。 */
const _commodityEls = new Map();
const _comGroupTitles = new Map();

// 商品期货价格量级差异极大（天然气 3.03 / 沪铜 109960），统一 2 位小数并去掉多余的 .0
function cqNum(v) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  return Number(Number(v).toFixed(2)).toLocaleString('en-US');
}
function cqSigned(v) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  return (v > 0 ? '+' : (v < 0 ? '-' : '')) + cqNum(Math.abs(v));
}
// 持仓量 / 成交量按「万 / 亿」缩写（不用 fmtVol —— 它带「股」字，对期货不合适）
function cqVol(v) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿';
  if (v >= 1e4) return (v / 1e4).toFixed(1) + '万';
  return Math.round(v).toLocaleString('en-US');
}

function renderCommodity() {
  const box = $('#comGrid');
  if (!box) return;
  if (!box.dataset.built) {
    box.innerHTML = '';
    COMMODITY_GROUPS.forEach(g => {
      const wrap = document.createElement('div');
      wrap.className = 'ig-group';
      wrap.dataset.group = g.title;
      const title = document.createElement('div');
      title.className = 'ig-title';
      _comGroupTitles.set(g.title, title);
      const row = document.createElement('div');
      row.className = 'ig-row';
      g.items.forEach(it => {
        const card = document.createElement('div');
        card.className = 'idx com';
        card.dataset.code = it.code;
        card.innerHTML = '<div class="n"></div><div class="v"></div><div class="c"></div>';
        _commodityEls.set(it.code, { box: card, n: card.children[0], v: card.children[1], c: card.children[2] });
        row.appendChild(card);
      });
      wrap.appendChild(title);
      wrap.appendChild(row);
      box.appendChild(wrap);
    });
    box.dataset.built = '1';
  }
  // 分组标题每次渲染都重写（这样切换语言后无需重建 DOM 也能跟着变）
  _comGroupTitles.forEach((el, zh) => setTxt(el, SL(zh, COM_GROUP_EN[zh] || zh)));
  let up = 0, dn = 0, flat = 0, live = 0, hi = null, lo = null;
  COMMODITY_LIST.forEach(it => {
    const e = _commodityEls.get(it.code);
    if (!e) return;
    const q = S.quotes[it.code];
    const has = !!(q && q.price != null);
    const pct = has ? q.changePct : null;
    const c = has ? cls(pct) : '';
    setTxt(e.n, tw(it.name));
    setTxt(e.v, has ? cqNum(q.price) : '—');
    setTok(e.v, 'col', c);
    setTxt(e.c, has ? cqSigned(q.change) + '  ' + fmtSigned(pct, 2) + '%' : '—');
    setTok(e.c, 'col', c);
    if (has) {
      live++;
      if ((pct || 0) > 0) up++; else if ((pct || 0) < 0) dn++; else flat++;
      if (pct != null) {
        if (hi === null || pct > hi.pct) hi = { pct, it };
        if (lo === null || pct < lo.pct) lo = { pct, it };
      }
      const parts = [SL('开', 'O') + ' ' + cqNum(q.open), SL('高', 'H') + ' ' + cqNum(q.high),
                     SL('低', 'L') + ' ' + cqNum(q.low)];
      if (q.openInterest != null) parts.push(t('com.oi', '持仓') + ' ' + cqVol(q.openInterest));
      if (q.volume != null) parts.push(t('com.vol', '成交') + ' ' + cqVol(q.volume));
      if (q.amplitude != null) parts.push(SL('振幅', 'Amp') + ' ' + fmt(q.amplitude, 2) + '%');
      if (q.time) parts.push(q.time);
      e.box.title = it.name + '  ' + it.code + '\n' + parts.join(' · ');
      e.box.classList.toggle('active', S.cur === it.code);
      flash(e.box, 'com:' + it.code, q.price);
    } else {
      e.box.title = it.name + '  ' + it.code;
      flash(e.box, 'com:' + it.code, null);
    }
  });
  const sum = $('#comSummary');
  if (sum) {
    sum.innerHTML =
      '<span class="com-t">' + t('com.title', '大宗商品期货') + '</span>' +
      '<span class="com-s">' + t('com.sub', '') + '</span>' +
      '<span class="com-stat">' +
        '<b class="up">' + t('com.up', '上涨') + ' ' + up + '</b>' +
        '<b class="down">' + t('com.down', '下跌') + ' ' + dn + '</b>' +
        '<b class="flat">' + t('com.flat', '平盘') + ' ' + flat + '</b>' +
      '</span>' +
      (hi ? '<span class="com-lead">' + t('com.leader', '领涨') + ' <b class="up">' + tw(hi.it.name) + ' ' + fmtSigned(hi.pct, 2) + '%</b></span>' : '') +
      (lo ? '<span class="com-lead">' + t('com.lagger', '领跌') + ' <b class="down">' + tw(lo.it.name) + ' ' + fmtSigned(lo.pct, 2) + '%</b></span>' : '');
  }
  const cnt = $('#commodityCount');
  if (cnt) cnt.textContent = live ? (up + '/' + dn) : String(COMMODITY_LIST.length);
}

function renderMarketSummary(list) {
  const bar = $('#marketSummary');
  if (!bar) return;
  if (S.view || S.market === 'index' || !list.length) { bar.hidden = true; return; }
  bar.hidden = false;
  let up = 0, dn = 0, flat = 0, topUp = null, topDn = null;
  for (let i = 0; i < list.length; i++) {
    const it = list[i], pct = it.q && it.q.changePct;
    if (pct == null || isNaN(pct)) continue;
    if (pct > 0) {
      up++;
      if (!topUp || pct > topUp.pct) topUp = { pct, meta: it.meta };
    } else if (pct < 0) {
      dn++;
      if (!topDn || pct < topDn.pct) topDn = { pct, meta: it.meta };
    } else {
      flat++;
    }
  }
  const total = up + dn + flat || 1;
  const upW = (up / total * 100).toFixed(1);
  const dnW = (dn / total * 100).toFixed(1);
  if (!bar.dataset.built) {
    bar.innerHTML =
      '<div class="ms-breadth">' +
        '<span class="ms-lbl">市场广度</span>' +
        '<span class="ms-stat up">涨 <b id="msUp">0</b></span>' +
        '<div class="ms-bar"><i class="ms-bar-up" id="msBarUp"></i><i class="ms-bar-dn" id="msBarDn"></i></div>' +
        '<span class="ms-stat down">跌 <b id="msDn">0</b></span>' +
        '<span class="ms-stat flat">平 <b id="msFlat">0</b></span>' +
      '</div>' +
      '<div class="ms-leaders">' +
        '<span class="ms-lead" id="msTopUp"></span>' +
        '<span class="ms-lead" id="msTopDn"></span>' +
      '</div>';
    bar.dataset.built = '1';
  }
  setTxt($('#msUp'), String(up));
  setTxt($('#msDn'), String(dn));
  setTxt($('#msFlat'), String(flat));
  const bu = $('#msBarUp'), bd = $('#msBarDn');
  if (bu && bu._w !== upW) { bu._w = upW; bu.style.width = upW + '%'; }
  if (bd && bd._w !== dnW) { bd._w = dnW; bd.style.width = dnW + '%'; }
  const tu = $('#msTopUp'), td = $('#msTopDn');
  if (tu) {
    if (topUp) {
      tu.dataset.code = topUp.meta.code;
      setTxt(tu, '领涨 ' + tw(topUp.meta.name || topUp.meta.code) + ' ' + fmtSigned(topUp.pct, 2) + '%');
      setTok(tu, 'col', 'up');
    } else {
      tu.dataset.code = '';
      setTxt(tu, '');
    }
  }
  if (td) {
    if (topDn) {
      td.dataset.code = topDn.meta.code;
      setTxt(td, '领跌 ' + tw(topDn.meta.name || topDn.meta.code) + ' ' + fmtSigned(topDn.pct, 2) + '%');
      setTok(td, 'col', 'down');
    } else {
      td.dataset.code = '';
      setTxt(td, '');
    }
  }
}

let _lastTableKey = '';
const TABLE_PAGE_STEP = 80;
let _moreSentinelIO = null;

function ensureLoadMoreBtn(totalCount, shownCount) {
  let bar = $('#loadMoreBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'loadMoreBar';
    bar.className = 'load-more-bar';
    const ts = document.querySelector('.table-scroll');
    if (ts && ts.parentNode) ts.parentNode.insertBefore(bar, ts.nextSibling);
    bar.addEventListener('click', () => {
      S._pageLimit = (S._pageLimit || TABLE_PAGE_STEP) + TABLE_PAGE_STEP;
      renderTable(true);
      refresh();
    });
    if ('IntersectionObserver' in window) {
      _moreSentinelIO = new IntersectionObserver(entries => {
        if (entries[0] && entries[0].isIntersecting && !bar.hidden && !S.view) {
          S._pageLimit = (S._pageLimit || TABLE_PAGE_STEP) + TABLE_PAGE_STEP;
          renderTable(true);
          refresh();
        }
      }, { rootMargin: '220px 0px' });
      _moreSentinelIO.observe(bar);
    }
  }
  if (shownCount < totalCount) {
    bar.hidden = false;
    setTxt(bar, `已显示 ${shownCount} / ${totalCount} 只 · 下滑或点击加载更多`);
  } else {
    bar.hidden = true;
  }
}

function renderTable(forceFull = true) {
  if (S.view) {
    const lmb = $('#loadMoreBar'); if (lmb) lmb.hidden = true;
    showView(S.view);
    return;
  }
  showView(null);
  renderPickBanner();
  renderSectorBar();
  updateUsPrePost();

  // 把顶部指数条移入「指数」tab 内容区：仅在指数分类下显示
  const idxSec = $('#indexSection');
  if (idxSec) {
    idxSec.hidden = (S.market !== 'index');
    if (S.market === 'index') renderIndexes();
  }

  // 「指数」tab 用分类卡片网格，替代原来的列表表格
  const grid = $('#grid');
  const emptyEl = $('#empty');
  const indexGrid = $('#indexGrid');
  if (S.market === 'index') {
    if (grid) grid.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    const msum = $('#marketSummary'); if (msum) msum.hidden = true;
    const lmb = $('#loadMoreBar'); if (lmb) lmb.hidden = true;
    if (indexGrid) { indexGrid.hidden = false; renderIndexGrid(); }
    $('#listCount').textContent = `${INDEX_TABLE_STOCKS.length} 只`;
    return;
  } else {
    if (grid) grid.hidden = false;
    if (indexGrid) indexGrid.hidden = true;
  }

  let list = filtered().map(s => ({ meta: s, q: S.quotes[s.code] || {} }));

  // 本地关键词过滤（全量 1193 只内存过滤，瞬间完成）
  const kw = (S.filter || '').trim().toLowerCase();
  if (kw) {
    list = list.filter(it =>
      (it.meta.name || '').toLowerCase().includes(kw) ||
      (it.meta.code || '').toLowerCase().includes(kw));
  }

  if (S.sortKey) {
    const k = S.sortKey;
    list.sort((x, y) => {
      let a = k === 'name' ? (x.meta.name || '') : x.q[k];
      let b = k === 'name' ? (y.meta.name || '') : y.q[k];
      if (k === 'name') return S.sortAsc ? a.localeCompare(b, 'zh') : b.localeCompare(a, 'zh');
      a = (a === null || a === undefined || isNaN(a)) ? -Infinity : a;
      b = (b === null || b === undefined || isNaN(b)) ? -Infinity : b;
      return S.sortAsc ? a - b : b - a;
    });
  }

  renderMarketSummary(list);

  emptyEl.hidden = list.length > 0;
  if (!list.length && kw) emptyEl.textContent = `没有匹配「${kw}」的自选股`;
  else if (!list.length) emptyEl.textContent = '这个分类下还没有自选股，点右上角「＋添加」或「导入自选股」。';

  // 分页窗口渲染：首屏只建 80 行 DOM（~1500 节点，而非 1193 行 ~25000 节点），彻底消除打开卡死！
  const filterKey = S.market + '|' + S.usSector + '|' + kw + '|' + (S.sortKey || '') + '|' + (S.sortAsc ? '1' : '0');
  if (filterKey !== S._lastFilterKey) {
    S._lastFilterKey = filterKey;
    S._pageLimit = TABLE_PAGE_STEP;
  }
  const limit = S._pageLimit || TABLE_PAGE_STEP;
  const slice = list.length > limit ? list.slice(0, limit) : list;
  ensureLoadMoreBtn(list.length, slice.length);

  const tb = $('#tbody');
  const tableKey = filterKey + '|' + slice.length;
  const needFull = forceFull || tableKey !== _lastTableKey || !S._dirtyQuotes;
  _lastTableKey = tableKey;
  const dirtySet = S._dirtyQuotes;

  const jobs = [];
  if (tb.children.length === 0 && slice.length > 0) {
    // 首次建表使用 DocumentFragment 一次性挂载，避免逐行触发浏览器重排
    const frag = document.createDocumentFragment();
    slice.forEach((it, i) => {
      const code = it.meta.code;
      let r = _rows.get(code);
      if (!r) { r = buildRow(code); _rows.set(code, r); }
      frag.appendChild(r.tr);
      jobs.push([r, it.meta, it.q, i]);
    });
    tb.appendChild(frag);
  } else {
    slice.forEach((it, i) => {
      const code = it.meta.code;
      let r = _rows.get(code);
      let isNew = false;
      if (!r) { r = buildRow(code); _rows.set(code, r); isNew = true; }
      if (tb.children[i] !== r.tr) tb.insertBefore(r.tr, tb.children[i] || null);
      if (needFull || isNew || (dirtySet && dirtySet.has(code))) {
        jobs.push([r, it.meta, it.q, i]);
      }
    });
    while (tb.children.length > slice.length) tb.removeChild(tb.lastElementChild);
  }
  if (dirtySet) dirtySet.clear();
  setTxt($('#listCount'), list.length ? `${list.length} 只` : '');
  if (jobs.length) paintRowsChunked(jobs);
}

/* v194：把整表单元格写入切成 rAF 小批。首帧同步画前 60 行（可见区），
   其余每帧 80 行；新一轮渲染用 token 作废上一轮剩余帧，避免重复/错位。 */
let _rowPaintToken = 0;
function paintRowsChunked(jobs) {
  const token = ++_rowPaintToken;
  const HEAD = 60, CHUNK = 80;
  let i = 0;
  const run = n => {
    const end = Math.min(i + n, jobs.length);
    for (; i < end; i++) {
      const [r, meta, q, idx] = jobs[i];
      updateRow(r, meta, q, idx);
    }
  };
  run(HEAD);
  if (i >= jobs.length) return;
  const step = () => {
    if (token !== _rowPaintToken) return;
    run(CHUNK);
    if (i < jobs.length) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* 美股盘前/盘后动态条：仅在美股标签下显示 */
function getUsMarketState() {
  const now = new Date();
  const year = now.getUTCFullYear();
  // 美东夏令时：3月第二个周日 02:00 至 11月第一个周日 02:00
  const marSecondSun = new Date(Date.UTC(year, 2, 14 - new Date(Date.UTC(year, 2, 1)).getUTCDay(), 7));
  const novFirstSun = new Date(Date.UTC(year, 10, 7 - new Date(Date.UTC(year, 10, 1)).getUTCDay(), 6));
  const isDst = now >= marSecondSun && now < novFirstSun;
  const etOffset = isDst ? -4 : -5;
  const etTime = new Date(now.getTime() + etOffset * 3600000);
  const day = etTime.getUTCDay();
  const hm = etTime.getUTCHours() * 60 + etTime.getUTCMinutes();

  if (day === 0 || day === 6) return { state: 'closed', label: '已休市', sub: '美股周末休市' };
  const preStart = isDst ? 4 * 60 : 5 * 60;
  const open = 9 * 60 + 30;
  const close = 16 * 60;
  const postEnd = isDst ? 20 * 60 : 21 * 60;

  if (hm >= preStart && hm < open) return { state: 'pre', label: '盘前交易中', sub: `美东时间 ${pad2(etTime.getUTCHours())}:${pad2(etTime.getUTCMinutes())}` };
  if (hm >= open && hm < close) return { state: 'regular', label: '盘中交易中', sub: `美东时间 ${pad2(etTime.getUTCHours())}:${pad2(etTime.getUTCMinutes())}` };
  if (hm >= close && hm < postEnd) return { state: 'post', label: '盘后交易中', sub: `美东时间 ${pad2(etTime.getUTCHours())}:${pad2(etTime.getUTCMinutes())}` };
  return { state: 'closed', label: '已休市', sub: '当前不在美股交易时段' };
}
function pad2(n) { return n < 10 ? '0' + n : '' + n; }

function renderSectorBar() {
  const bar = $('#usSectorBar');
  if (!bar) return;
  if (S.market !== 'us') { bar.hidden = true; return; }
  bar.hidden = false;

  // 统计各分类数量（基于当前美股列表，不含关键词过滤）
  const usStocks = S.stocks.filter(s => (s.market || 'a') === 'us');
  const counts = {};
  usStocks.forEach(s => {
    const q = S.quotes[s.code] || {};
    const cat = q.category || (S.sectors[s.code] || {}).category || '其他';
    counts[cat] = (counts[cat] || 0) + 1;
  });

  $$('#usSectorBar .sector-chip').forEach(chip => {
    const cat = chip.dataset.cat || '';
    const n = cat ? (counts[cat] || 0) : usStocks.length;
    const em = chip.querySelector('.sc-count');
    if (em) em.textContent = n ? ' ' + n : '';
    chip.classList.toggle('active', (chip.dataset.cat || '') === S.usSector);
  });
}

const _usppFutures = [
  { code: 'hf_NQ', label: '纳指期货' },
  { code: 'hf_ES', label: '标普期货' },
  { code: 'hf_YM', label: '道指期货' }
];
const _usppStocks = [
  { code: 'usAAPL', label: '苹果' },
  { code: 'usNVDA', label: '英伟达' },
  { code: 'usTSLA', label: '特斯拉' },
  { code: 'usMSFT', label: '微软' },
  { code: 'usAMZN', label: '亚马逊' },
  { code: 'usGOOGL', label: '谷歌' }
];
const _usppEls = {};

function updateUsPrePost() {
  const bar = $('#usPrePostBar');
  if (!bar) return;
  if (S.market !== 'us') { bar.hidden = true; return; }
  bar.hidden = false;

  if (!bar.dataset.built) {
    const mkItem = i => `<div class="uspp-item" data-code="${i.code}"><span class="uspp-n">${i.label}</span><span class="uspp-v">—</span><span class="uspp-p"></span></div>`;
    bar.innerHTML =
      '<div class="uspp-state" id="usppState"><span class="uspp-dot"></span><span class="uspp-label" id="usppLabel"></span><span class="uspp-sub" id="usppSub"></span></div>' +
      '<div class="uspp-group">' + _usppFutures.map(mkItem).join('') + '</div>' +
      '<div class="uspp-sep"></div>' +
      '<div class="uspp-group">' + _usppStocks.map(mkItem).join('') + '</div>';
    bar.querySelectorAll('.uspp-item[data-code]').forEach(el => {
      _usppEls[el.dataset.code] = { box: el, v: el.children[1], p: el.children[2] };
    });
    bar.dataset.built = '1';
  }

  const state = getUsMarketState();
  const chipClass = 'uspp-state-' + (state.state === 'pre' ? 'pre' : state.state === 'post' ? 'post' : state.state === 'regular' ? 'regular' : 'closed');
  const stEl = $('#usppState');
  if (stEl) setTok(stEl, 'st', chipClass);
  setTxt($('#usppLabel'), state.label);
  setTxt($('#usppSub'), state.sub);

  const allItems = _usppFutures.concat(_usppStocks);
  for (let idx = 0; idx < allItems.length; idx++) {
    const code = allItems[idx].code;
    const e = _usppEls[code];
    if (!e) continue;
    const q = S.quotes[code];
    if (!q || q.price == null) {
      setTxt(e.v, '—'); setTok(e.v, 'col', '');
      setTxt(e.p, ''); setTok(e.p, 'col', '');
    } else {
      const c = q.changePct > 0 ? 'up' : q.changePct < 0 ? 'down' : '';
      const sgn = q.changePct > 0 ? '+' : '';
      setTxt(e.v, q.price.toFixed(2)); setTok(e.v, 'col', c);
      setTxt(e.p, q.changePct != null ? (sgn + q.changePct.toFixed(2) + '%') : '—'); setTok(e.p, 'col', c);
      flash(e.box, 'uspp:' + code, q.price);
    }
  }
}

/* ------------------------------------------------ K线面板 */
function metaOf(code) {
  const hit = S.stocks.find(x => x.code === code) || S.virtual[code];
  if (hit) return hit;
  // 大宗商品是「虚拟」标的，没被点开过的不会进 S.virtual —— 在这里按静态清单补出名称，
  // 否则 K线右侧列表里 82 个品种只会显示 hf_CL / nf_RB0 这种代码。
  if (typeof COMMODITY_LIST !== 'undefined') {
    const c = COMMODITY_LIST.find(x => x.code === code);
    if (c) return { code: c.code, name: c.name, market: 'fut', virtual: true };
  }
  return null;
}

/* 悬停预取：鼠标移到列表行 / 指数卡片时，提前向后端请求 K 线并写入缓存，
   真正点击打开时基本命中缓存，K 线秒出。不阻塞渲染、不等待结果。 */
let _prefetchTimer = null, _prefetchLast = '';
function prefetchKl(code, kcode) {
  const fc = kcode || code;
  if (!fc || fc === _prefetchLast || fc === (S.curK || S.cur)) return;
  if (_prefetchTimer) clearTimeout(_prefetchTimer);
  _prefetchTimer = setTimeout(() => {
    _prefetchLast = fc;
    fetch(`/api/kline?code=${encodeURIComponent(fc)}&period=day&count=180`, { cache: 'no-store' })
      .then(() => {}).catch(() => {});
  }, 90);
}

/* 后台批量预热 K 线缓存：并发拉取给定 (标的,周期) 组合，命中后端缓存后点击即秒出。
   不阻塞渲染、不等待结果；前端已缓存的自动跳过，避免重复请求。 */
let _warmQueue = [], _warmRunning = false;
function warmKlineBatch(items) {
  // items: [[code, period], ...]
  const want = [];
  for (const [c, p] of items) {
    if (!c || !p) continue;
    if (c === (S.curK || S.cur) && p === S.period) continue;       // 当前正打开的无需预热
    if (S._klCache && S._klCache[cacheKey(c, p)]) continue;        // 已缓存则跳过
    want.push([c, p]);
  }
  if (!want.length) return;
  _warmQueue.push(...want);
  if (_warmRunning) return;
  _warmRunning = true;
  (async () => {
    while (_warmQueue.length) {
      const batch = _warmQueue.splice(0, 10);                      // 并发上限 10，避免打爆后端
      await Promise.all(batch.map(([c, p]) =>
        fetch(`/api/kline?code=${encodeURIComponent(c)}&period=${p}&count=180`, { cache: 'no-store' })
          .then(() => {}).catch(() => {})
      ));
    }
    _warmRunning = false;
  })();
}

/* 取消启动/切tab时的 24 并发 K 线预热风暴（避免打开网页瞬间打爆浏览器与本地服务）；
   改为悬停单只标的时再按需轻量预取 prefetchKl。 */
function warmVisibleKl() {}

/* -------- 指标参数设置（右键 MA / RSI 按钮） -------- */
const MA_FALLBACK = [5, 10, 20, 60];
function openIndPop(target, kind) {
  const pop = $('#klIndPop');
  if (!pop) return;
  $('#klIndTitle').textContent = kind === 'ma' ? 'MA 均线参数' : 'RSI 参数';
  const body = $('#klIndBody');
  const lang = window.__lang || 'zh-CN';
  if (kind === 'ma') {
    const ps = S.maPeriods || MA_FALLBACK;
    const names = lang === 'en' ? ['Fast', 'Med 1', 'Med 2', 'Slow'] : ['快线', '中线1', '中线2', '慢线'];
    syncClr();
    const cur = [CLR.ma5, CLR.ma10, CLR.ma20, CLR.ma60];
    body.innerHTML = [0, 1, 2, 3].map(i =>
      '<label class="kl-ind-field"><span class="kl-ind-lb ' + ['c0','c1','c2','c3'][i] + '">MA' + (i + 1) + '</span>' +
      '<input type="number" min="1" max="999" step="1" value="' + (ps[i] != null ? ps[i] : MA_FALLBACK[i]) + '" data-mi="' + i + '">' +
      '<input type="color" class="kl-ind-color" value="' + (cur[i] || '#888888') + '" data-mc="' + i + '" title="' + (lang === 'en' ? 'Line color' : '线条颜色') + '">' +
      '<span class="kl-ind-hint">' + names[i] + '</span></label>').join('');
  } else {
    syncClr();
    body.innerHTML = '<label class="kl-ind-field"><span class="kl-ind-lb c4">RSI</span>' +
      '<input type="number" min="2" max="999" step="1" value="' + (S.rsiPeriod || 10) + '" data-rsi="1">' +
      '<input type="color" class="kl-ind-color" value="' + (CLR.rsi || '#4a9eff') + '" data-rc="1" title="' + (lang === 'en' ? 'Line color' : '线条颜色') + '">' +
      '<span class="kl-ind-hint">' + (lang === 'en' ? 'Period' : '周期') + '</span></label>';
  }
  pop.dataset.kind = kind;
  pop.hidden = false;
  // 定位到触发按钮下方（相对 K线面板）
  const panel = $('#klPanel');
  const pr = panel.getBoundingClientRect();
  const tr = target.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(tr.left - pr.left, pr.width - pop.offsetWidth - 8)) + 'px';
  pop.style.top = (tr.bottom - pr.top + 6) + 'px';
  const first = body.querySelector('input');
  if (first) { first.focus(); first.select(); }
}
function applyIndPop() {
  const pop = $('#klIndPop');
  if (!pop || pop.hidden) return;
  const kind = pop.dataset.kind;
  if (kind === 'ma') {
    const vals = [0, 1, 2, 3].map(i => {
      const el = document.querySelector('#klIndBody input[data-mi="' + i + '"]');
      let v = parseInt(el && el.value, 10);
      if (!v || v < 1 || v > 999) v = MA_FALLBACK[i];
      return v;
    });
    S.maPeriods = vals;
    try { localStorage.setItem('kp_ma_periods', JSON.stringify(vals)); } catch (_) {}
    S.maColors = [0, 1, 2, 3].map(i => {
      const c = document.querySelector('#klIndBody input[data-mc="' + i + '"]');
      return (c && /^#[0-9a-fA-F]{6}$/.test(c.value)) ? c.value.toUpperCase() : null;
    });
    try { localStorage.setItem('kp_ma_colors', JSON.stringify(S.maColors)); } catch (_) {}
  } else {
    const el = document.querySelector('#klIndBody input[data-rsi]');
    let v = parseInt(el && el.value, 10);
    if (!v || v < 2 || v > 999) v = 10;
    S.rsiPeriod = v;
    try { localStorage.setItem('kp_rsi_period', v); } catch (_) {}
    const c = document.querySelector('#klIndBody input[data-rc]');
    S.rsiColor = (c && /^#[0-9a-fA-F]{6}$/.test(c.value)) ? c.value.toUpperCase() : null;
    try { localStorage.setItem('kp_rsi_color', S.rsiColor || ''); } catch (_) {}
  }
  pop.hidden = true;
  syncClr();
  drawChart();   // S.kdata 仍在，用新参数直接重绘
}
function resetIndPop() {
  const pop = $('#klIndPop');
  if (!pop || pop.hidden) return;
  S.maColors = [null, null, null, null];
  S.rsiColor = null;
  try { localStorage.removeItem('kp_ma_colors'); localStorage.removeItem('kp_rsi_color'); } catch (_) {}
  syncClr();
  pop.hidden = true;
  drawChart();   // 恢复默认立即生效并关闭（避免把默认色存成自定义色）
  return;
  if (pop.dataset.kind === 'ma') {
    [0, 1, 2, 3].forEach(i => {
      const el = document.querySelector('#klIndBody input[data-mi="' + i + '"]');
      if (el) el.value = MA_FALLBACK[i];
      const c = document.querySelector('#klIndBody input[data-mc="' + i + '"]');
      if (c) c.value = [CLR.ma5, CLR.ma10, CLR.ma20, CLR.ma60][i];
    });
  } else {
    const el = document.querySelector('#klIndBody input[data-rsi]');
    if (el) el.value = 10;
    const c = document.querySelector('#klIndBody input[data-rc]');
    if (c) c.value = CLR.rsi;
  }
}

/* -------- ETF 持仓浮层（美股 ETF：前 25 大成份股，点击个股可看其 K 线） -------- */
const _klHoldCache = {};
function closeKlHoldings() {
  const p = $('#klHoldingsPop');
  if (p) p.hidden = true;
}
function renderKlHoldings(res) {
  const list = $('#klHoldList');
  if (!list) return;
  const hs = res.holdings || [];
  const metaEl = $('#klHoldMeta');
  if (metaEl) {
    const en = (window.__lang || 'zh-CN') === 'en';
    metaEl.textContent = (res.date ? (en ? 'As of ' : '持仓日期 ') + res.date : '') +
      (res.count ? ' · ' + t('kl.hold.count').replace('{n}', res.count) : '');
  }
  if (!hs.length) { list.innerHTML = '<div class="kl-hold-loading">' + t('kl.hold.empty') + '</div>'; return; }
  const head = '<div class="kl-hold-head-row">' +
    '<span class="h-no">#</span>' +
    '<span class="h-sym">' + t('kl.hold.symbol') + '</span>' +
    '<span class="h-nm">' + t('kl.hold.name') + '</span>' +
    '<span class="h-w">' + t('kl.hold.weight') + '</span>' +
    '<span class="h-sh">' + t('kl.hold.shares') + '</span></div>';
  const rows = hs.map((h, i) => {
    const sym = String(h.symbol || '').replace(/[^A-Za-z0-9.\-]/g, '');
    return '<div class="kl-hold-row" data-sym="' + sym + '">' +
      '<span class="h-no">' + (i + 1) + '</span>' +
      '<span class="h-sym">' + sym + '</span>' +
      '<span class="h-nm"></span>' +
      '<span class="h-w">' + (h.weight || '—') + '</span>' +
      '<span class="h-sh">' + (h.shares || '—') + '</span></div>';
  }).join('');
  list.innerHTML = head + rows;
  list.querySelectorAll('.kl-hold-row').forEach((row, i) => {
    const nm = row.querySelector('.h-nm');
    if (nm) { nm.textContent = tw(hs[i].name || ''); nm.title = hs[i].name || ''; }
  });
}
async function toggleKlHoldings() {
  const pop = $('#klHoldingsPop');
  if (!pop) return;
  if (!pop.hidden) { pop.hidden = true; return; }
  const code = S.cur;
  if (!code) return;
  pop.hidden = false;
  const list = $('#klHoldList');
  const meta = metaOf(code) || {};
  const symEl = $('#klHoldSym');
  if (symEl) symEl.textContent = (meta.name ? tw(meta.name) + ' · ' : '') + code.replace(/^us/i, '');
  if (_klHoldCache[code]) { renderKlHoldings(_klHoldCache[code]); return; }
  list.innerHTML = '<div class="kl-hold-loading">…</div>';
  $('#klHoldMeta').textContent = '';
  try {
    const res = await fetchJSON('/api/etfholdings?code=' + encodeURIComponent(code));
    if (!res || !res.ok || !(res.holdings || []).length) throw new Error((res && res.error) || 'empty');
    _klHoldCache[code] = res;
    renderKlHoldings(res);
  } catch (e) {
    list.innerHTML = '<div class="kl-hold-loading">' + t('kl.hold.fail') + '</div>';
  }
}

async function openKl(code, kcode) {
  // ETF 持仓按钮：仅美股 ETF 显示（含指数卡片里的 IWM/OEF 代理）
  const _hbtn = $('#klHoldingsBtn');
  if (_hbtn) {
    const _meta = metaOf(code) || {};
    const _holdable = String(code).toLowerCase().startsWith('us') && (
      isETF(code, _meta.name) ||
      (typeof ETF_LIST !== 'undefined' && ETF_LIST.some(s => s.code === code)) ||
      (typeof DIV_LIST !== 'undefined' && DIV_LIST.some(s => s.code === code)));
    _hbtn.hidden = !_holdable;
  }
  closeKlHoldings();
  const inStocks = S.stocks.find(x => x.code === code);
  if (!inStocks) {
    const entry = INDEXES.find(i => i.code === code);
    const fixed = (typeof ETF_LIST !== 'undefined' && ETF_LIST.find(s => s.code === code)) ||
                  (typeof DIV_LIST !== 'undefined' && DIV_LIST.find(s => s.code === code));
    const com = (typeof COMMODITY_LIST !== 'undefined' && COMMODITY_LIST.find(s => s.code === code));
    // 指数 tab 卡片网格里的虚拟标的（如 fx_DINIW 美元指数）也要能解析出名称
    const its = (typeof INDEX_TABLE_STOCKS !== 'undefined' && INDEX_TABLE_STOCKS.find(s => s.code === code));
    S.virtual[code] = {
      code,
      name: entry ? entry.label : (fixed ? fixed.name : (com ? com.name : (its ? its.name : code))),
      market: classifyJS(code),
      kcode: kcode || code,
      virtual: true
    };
  }
  const prevCur = S.cur;
  S.cur = code;
  S.curK = kcode || code;
  S.period = 'day';
  S.klZoom = 1;
  // 趋势线：换标的前先清掉上一个标的的线（每笔改动都已落盘），随后由 loadTrend() 载入当前标的
  if (TV.trend && TV.trend.code !== code) {
    TV.trend.code = null; TV.trend.lines = []; TV.trend.sel = null;
    TV.trend.pending = null; TV.trend.cur = null; TV.trend.hover = null; TV.trend.drag = null;
  }
  // 计算当前在「列表」中的位置，用于上下切换：指数条点开按指数条顺序，自选股按当前分类
  if (inStocks) {
    S.seq = filtered();
  } else if (typeof COMMODITY_LIST !== 'undefined' && COMMODITY_LIST.some(s => s.code === code)) {
    // 大宗商品：上下切换在 82 个商品品种之间循环，不要串到指数列表
    S.seq = COMMODITY_LIST.map(s => ({ code: s.code }));
  } else {
    S.seq = INDEX_TABLE_STOCKS.filter(i => i.code).map(i => ({ code: i.code, kcode: i.kcode }));
  }
  S.seqIdx = S.seq.findIndex(x => x.code === code);
  $$('.pbtn').forEach(b => b.classList.toggle('active', b.dataset.period === 'day'));
  $('#klPanel').hidden = false;
  $('#klMask').hidden = false;
  setKlFullscreen(S.klFullscreen);
  updateKlHeader();
  // O(1) 切换高亮行，避免点击开 K 线时重排整张 1000+ 行的表格导致卡顿
  if (prevCur && prevCur !== code) {
    const pr = _rows.get(prevCur); if (pr) pr.tr.classList.remove('active');
    if (_idxEls[prevCur]) _idxEls[prevCur].box.classList.remove('active');
    if (_topTickerEls[prevCur]) _topTickerEls[prevCur].box.classList.remove('active');
  }
  const nr = _rows.get(code); if (nr) nr.tr.classList.add('active');
  if (_idxEls[code]) _idxEls[code].box.classList.add('active');
  if (_topTickerEls[code]) _topTickerEls[code].box.classList.add('active');
  loadKl();
  loadTrend();
  // 立即补拉当前标的行情（尤其从搜索/财报点进来的非自选标的），避免头部涨跌长时间显示 "—"
  try {
    let arr;
    if (await detectBackend()) {
      const d = await api('/api/quotes?codes=' + encodeURIComponent(code));
      arr = (d && d.data) ? d.data : [];
    } else {
      arr = await fetchQuotesClient([code]);
    }
    arr.forEach(q => { S.quotes[q.code] = q; });
    updateKlHeader();
  } catch (e) { /* 行情拉取失败不影响 K 线展示 */ }
  // 分享链接带上股票：更新地址栏 hash（不触发页面跳转）
  try { history.replaceState(null, '', '#kl&code=' + encodeURIComponent(S.cur)); } catch (e) {}
}

function gotoAdjacent(dir) {
  if (!S.seq || !S.seq.length) return;
  let i = (S.seqIdx ?? 0) + dir;
  if (i < 0) i = S.seq.length - 1;
  if (i >= S.seq.length) i = 0;
  const s = S.seq[i];
  if (s) openKl(s.code, s.kcode);
}

function closeKl() {
  S.cur = null; S.kdata = null;
  S.shareContext = 'page'; S.shareKl = null;
  $('#klPanel').hidden = true;
  $('#klMask').hidden = true;
  // 清除地址栏的 kl hash，避免分享链接残留旧股票
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  $('#klPanel').classList.remove('fullscreen');
  if (TV.measure) { TV.measure.active = false; TV.measure.pts = []; }
  clearMeasureDom();
  const mb = $('#klMeasure'); if (mb) mb.classList.remove('active');
  if (TV.brush) { TV.brush.active = false; clearBrush(); }
  const bcv = $('#klBrushCanvas'); if (bcv) bcv.classList.remove('active');
  const bbtn = $('#klBrush'); if (bbtn) bbtn.classList.remove('active');
  // 趋势线：只退出工具态，已画的线按代码留在 localStorage，下次打开还在
  if (TV.trend) { TV.trend.active = false; TV.trend.pending = null; TV.trend.cur = null; TV.trend.drag = null; TV.trend.hover = null; TV.trend.sel = null; }
  const tcv = $('#klTrendCanvas'); if (tcv) tcv.classList.remove('active');
  const tbtn = $('#klTrend'); if (tbtn) tbtn.classList.remove('active');
  const th = $('#klTrendHint'); if (th) th.hidden = true;
  const tbox = $('#klBox'); if (tbox) tbox.classList.remove('kl-trend-hot');
  const cursorBtn = $('#toolCursor'); if (cursorBtn) cursorBtn.classList.add('active');
  renderTable();
}

function setKlFullscreen(on) {
  S.klFullscreen = !!on;
  $('#klPanel').classList.toggle('fullscreen', S.klFullscreen);
  const btn = $('#klFullscreen');
  if (btn) btn.title = S.klFullscreen ? '退出全屏' : '全屏';
  if (S.cur) setTimeout(tvResize, 60);
}

function toggleKlFullscreen() {
  setKlFullscreen(!S.klFullscreen);
}

/* 优选股的基本面区块 */
function renderFund(s) {
  const box = $('#klFund');
  const p = S.picks[s.code];
  if (!p) { box.hidden = true; box.innerHTML = ''; return; }
  const sg = v => (v > 0 ? 'up' : (v < 0 ? 'down' : ''));
  const items = [
    ['行业', p.industry || '—', ''],
    ['总市值', p.cap + '亿', ''],
    ['市盈率', p.pe ?? '—', ''],
    ['市净率', p.pb ?? '—', ''],
    ['2025 ROE', p.roe2025 + '%', 'up'],
    ['2025 净利', p.np2025_yi + '亿', ''],
    ['2025 净利同比', fmtSigned(p.npGrow2025, 1) + '%', sg(p.npGrow2025)],
    ['2025 营收同比', p.revGrow2025 == null ? '—' : fmtSigned(p.revGrow2025, 1) + '%', sg(p.revGrow2025)],
    ['毛利率', p.grossMargin == null ? '—' : p.grossMargin + '%', ''],
    ['26Q1 净利同比', fmtSigned(p.npGrow2026Q1, 1) + '%', sg(p.npGrow2026Q1)],
    ['年初至今', fmtSigned(p.ytd, 1) + '%', sg(p.ytd)],
    ['近60日', p.d60 == null ? '—' : fmtSigned(p.d60, 1) + '%', sg(p.d60)],
    ['距一年高点', fmtSigned(p.drawdown, 1) + '%', sg(p.drawdown)],
    ['综合评分', p.score, '']
  ];
  box.innerHTML = `<div class="kf-title">业绩优选 · 基本面</div>` +
    items.map(x => `<div class="kf"><span>${x[0]}</span><b class="${x[2]}">${x[1]}</b></div>`).join('');
  box.hidden = false;
}

async function loadProfile(code) {
  if (!code) return;
  // 商品期货没有「公司资料」，跳过无谓请求，直接显示空态
  if (/^(hf_|nf_)/i.test(String(code))) { S.profiles[code] = null; renderProfile(null); return; }
  // 命中缓存直接渲染
  if (S.profiles[code]) { renderProfile(S.profiles[code]); return; }
  const box = $('#klProfile');
  const body = $('#klProfileBody');
  box.hidden = false;
  body.textContent = t('kl.profile.loading');
  body.classList.remove('empty');
  try {
    let data = null;
    if (await detectBackend()) {
      const d = await api('/api/profile?code=' + encodeURIComponent(code));
      if (d && d.ok && d.data) data = d.data;
    } else {
      // 公开站无后端：尝试读 profiles.json 快照
      try {
        const j = await fetchJSON('profiles.json');
        const profs = (j && j.profiles) ? j.profiles : j;
        data = (profs && profs[code]) || null;
      } catch (e) { data = null; }
    }
    S.profiles[code] = data; // 缓存，避免反复请求
    renderProfile(data);
  } catch (e) {
    S.profiles[code] = null;
    renderProfile(null);
  }
}

function renderProfile(p) {
  const box = $('#klProfile');
  const body = $('#klProfileBody');
  if (!box || !body) return;
  if (!p || p.error) {
    box.hidden = false;
    body.innerHTML = '<span class="empty">暂无公司简介数据</span>';
    body.classList.add('empty');
    return;
  }
  // 指数 / ETF 基金：无公司档案，显示结构化提示
  if (p.type === 'etf' || p.type === 'index') {
    box.hidden = false;
    const tag = p.type === 'index' ? '指数' : '指数 / ETF 基金';
    const nameLine = p.name ? `<div class="kp-fund-name">${escapeHtml(tw(p.name))}</div>` : '';
    const desc = p.summary ? `<div class="kp-fund-desc">${escapeHtml(tw(p.summary))}</div>` : '';
    body.innerHTML = `<div class="kp-badge">${tag}，无公司档案</div>${nameLine}${desc}`;
    body.classList.remove('empty');
    return;
  }
  const meta = [];
  if (p.sector) meta.push(`行业：${tw(p.sector)}`);
  if (p.industry) meta.push(`细分：${tw(p.industry)}`);
  if (p.country) meta.push(`地区：${tw(p.country)}`);
  if (p.employees) meta.push(`员工：${Number(p.employees).toLocaleString('zh-CN')} 人`);
  const metaHtml = meta.length ? `<div class="kp-meta">${meta.map(x => `<span>${x}</span>`).join('')}</div>` : '';
  const webHtml = p.website ? `<a class="kp-link" href="${p.website}" target="_blank" rel="noopener">官网 ↗</a>` : '';
  body.innerHTML = metaHtml + `<div>${p.summary ? escapeHtml(tw(p.summary)) : t('kl.profile.none')}</div>` + webHtml;
  body.classList.remove('empty');
  box.hidden = false;
}

function escapeHtml(s) {
  if (!s) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function updateKlHeader() {
  const s = metaOf(S.cur);
  if (!s) return;
  const q = S.quotes[S.cur] || {};
  const mk = s.market || 'a';
  const isEtf = isETF(s.code, s.name);
  const c = cls(q.changePct);
  $('#klName').textContent = s.name || s.code;
  $('#klCode').textContent = (s.code || '').replace(/^(sh|sz|bj|hk|us|hf_|nf_)/i, '').toUpperCase();
  $('#klTag').textContent = MK_LABEL[mk] || mk;
  const p = $('#klPrice'); p.textContent = fmtPrice(q.price, mk, s.code, s.name); p.className = 'p ' + c;
  const ch = $('#klChange');
  ch.textContent = `${fmtSigned(q.change, isEtf ? 3 : 2)}  ${fmtSigned(q.changePct, 2)}%`;
  ch.className = 'c ' + c;

  // 商品期货没有「换手 / 市盈率 / 市净率 / 总市值」这些股票字段，换成 持仓量 并保留 成交量（单位＝手）
  const isFut = (mk === 'fut');
  const st = isFut ? [
    ['今开', fmtPrice(q.open, mk, s.code, s.name), cls(q.open - q.prevClose)],
    [/^nf_/i.test(s.code) ? '昨结算' : '昨收', fmtPrice(q.prevClose, mk, s.code, s.name), ''],
    ['最高', fmtPrice(q.high, mk, s.code, s.name), cls(q.high - q.prevClose)],
    ['最低', fmtPrice(q.low, mk, s.code, s.name), cls(q.low - q.prevClose)],
    ['振幅', q.amplitude != null ? fmt(q.amplitude, 2) + '%' : '—', ''],
    ['持仓量', q.openInterest != null ? cqVol(q.openInterest) + '手' : '—', ''],
    ['成交量', q.volume != null ? cqVol(q.volume) + '手' : '—', ''],
    ['时间', fmtQuoteTime(q.time), '']
  ] : [
    ['今开', fmtPrice(q.open, mk, s.code, s.name), cls(q.open - q.prevClose)],
    ['昨收', fmtPrice(q.prevClose, mk, s.code, s.name), ''],
    ['最高', fmtPrice(q.high, mk, s.code, s.name), cls(q.high - q.prevClose)],
    ['最低', fmtPrice(q.low, mk, s.code, s.name), cls(q.low - q.prevClose)],
    ['振幅', q.amplitude != null ? fmt(q.amplitude, 2) + '%' : '—', ''],
    ['换手', q.turnover ? fmt(q.turnover, 2) + '%' : '—', ''],
    ['成交量', fmtVol(q.volume), ''],
    ['成交额', fmtAmt(q.amount, q.currency), ''],
    ['市盈率', q.pe != null ? fmt(q.pe, 2) : '—', ''],
    ['市净率', q.pb != null ? fmt(q.pb, 2) : '—', ''],
    ['总市值', q.mktcap != null ? fmt(q.mktcap / 10000, 2) + '万亿' : '—', ''],
    ['时间', fmtQuoteTime(q.time), '']
  ];
  $('#klStats').innerHTML = st.map(x =>
    `<div class="st"><span>${x[0]}</span><b class="${x[2]}">${x[1]}</b></div>`).join('');

  renderFund(s);
  loadProfile(S.cur);

  const seqEl = $('#klSeq');
  if (S.seq && S.seq.length > 1) {
    seqEl.textContent = `(${S.seqIdx + 1}/${S.seq.length})`;
  } else {
    seqEl.textContent = '';
  }
  const single = !S.seq || S.seq.length <= 1;
  $('#klPrev').disabled = single;
  $('#klNext').disabled = single;
  // 商品期货只有日线源：4H/6H/8H 直接置灰，避免「点了却是不支持」的糊涂状态
  $$('.pbtn').forEach(b => {
    if (!['h4', 'h6', 'h8'].includes(b.dataset.period)) return;
    b.disabled = isFut;
    b.title = isFut ? SL('商品期货暂无小时级数据（仅 日K / 周K / 月K / 年K）', 'No intraday data for commodity futures') : '';
  });
  renderWatchlist();
}

function renderWatchlist() {
  const box = $('#klWatchlist');
  if (!box) return;
  const seq = S.seq || [];
  if (!seq.length) {
    box.innerHTML = '<div class="kl-watch-empty">暂无自选列表</div>';
    return;
  }
  box.innerHTML = seq.map((s, i) => {
    const meta = metaOf(s.code);
    const q = S.quotes[s.code] || {};
    const mk = meta ? meta.market : (s.market || 'a');
    const name = meta ? meta.name : s.code;
    const codeDisp = (s.code || '').replace(/^(sh|sz|bj|hk|us|hf_|nf_)/i, '').toUpperCase();
    const isEtf = isETF(s.code, name);
    const c = cls(q.changePct);
    const pctTxt = q.changePct != null ? fmtSigned(q.changePct, 2) + '%' : '—';
    const priceTxt = q.price != null ? fmtPrice(q.price, mk, s.code, name) : '—';
    const active = S.cur === s.code ? 'active' : '';
    return `<div class="kl-watch-item ${active}" data-idx="${i}" data-code="${s.code}">
      <div><div class="wn">${name}</div><div class="wc">${codeDisp}</div></div>
      <div class="wp ${c}">${priceTxt}</div>
      <div class="wc2 ${c}">${pctTxt}</div>
    </div>`;
  }).join('');
}

function cacheKey(code, period) { return `${code}|${period}`; }

async function loadKl(allowFallback = true) {
  if (!S.cur) return;
  // 切换标的 / 周期时，旧的测量点 / 笔刷已对不上新数据，先清空叠加层
  if (TV.measure) { TV.measure.pts = []; renderMeasure(); }
  if (TV.brush) clearBrush();
  const fetchCode = S.curK || S.cur;
  const key = cacheKey(fetchCode, S.period);
  const cached = S._klCache[key];
  const now = Date.now();

  // 先用缓存画一版，避免白屏/长时间等待
  if (cached && now - cached.t < 120000) {
    S.kdata = cached.data;
    drawChart();
  } else {
    $('#klLoading').hidden = false;
  }

  S.hover = -1;
  let fetched = null;
  try {
    const hasBackend = await detectBackend();
    if (hasBackend) {
      try {
        fetched = await api(`/api/kline?code=${encodeURIComponent(fetchCode)}&period=${S.period}&count=180`);
      } catch (e) {
        console.error('[kline] backend fetch failed:', e);
        // 后端失败时回落到公开站直接抓腾讯，避免白屏
        fetched = await fetchKlineClient(fetchCode, S.period, 180);
      }
    } else {
      fetched = await fetchKlineClient(fetchCode, S.period, 180);
    }
  } catch (e) {
    console.error('[kline] all fetch failed:', e);
    fetched = { ok: false, data: [] };
  }

  // 公开站小时周期回退到日K时，保持按钮高亮为当前小时按钮，避免闪烁
  if (allowFallback && S.period !== 'minute' && fetched && fetched.note && fetched.type === 'day') {
    // 已拿到日K fallback 数据，直接渲染并显示提示
  }

  // 请求失败但本地有缓存时，保留缓存避免白屏
  const hasCache = cached && cached.data && cached.data.ok && cached.data.data && cached.data.data.length;
  if (!fetched.ok && hasCache) {
    S.kdata = cached.data;
  } else {
    S.kdata = fetched;
    if (fetched.ok && fetched.data && fetched.data.length) {
      S._klCache[key] = { t: Date.now(), data: JSON.parse(JSON.stringify(fetched)) };
    }
  }

  $('#klLoading').hidden = true;
  drawChart();
}

/* ------------------------------------------------ 指标计算（MA / RSI） */
function ma(arr, n) {
  const out = new Array(arr.length).fill(null);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i].c;
    if (i >= n) sum -= arr[i - n].c;
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

function rsi(arr, n = 10) {
  const out = new Array(arr.length).fill(null);
  if (arr.length <= n) return out;
  let avgGain = 0, avgLoss = 0;
  for (let i = 1; i <= n; i++) {
    const ch = arr[i].c - arr[i - 1].c;
    avgGain += Math.max(ch, 0);
    avgLoss += Math.max(-ch, 0);
  }
  avgGain /= n;
  avgLoss /= n;
  out[n] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = n + 1; i < arr.length; i++) {
    const ch = arr[i].c - arr[i - 1].c;
    const gain = Math.max(ch, 0);
    const loss = Math.max(-ch, 0);
    avgGain = (avgGain * (n - 1) + gain) / n;
    avgLoss = (avgLoss * (n - 1) + loss) / n;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

/* ------------------------------------------------ 富途牛牛风格 K线图表 */
let UP = '#ff4d4f', DOWN = '#0ecb81';   // 红涨绿跌（随主题自动加深，见 syncClr）
let UP_FILL = 'rgba(255,77,79,0.45)', DOWN_FILL = 'rgba(14,203,129,0.45)';  // 随主题加深（成交量柱）

/* K线样式样板（参考 TradingView 的「蜡烛 / 空心蜡烛」选项）：
   实心K:   涨红、跌绿均为实心柱体（无边框）
   空心K:   涨=透明体 + 红描边（TradingView Hollow 经典：上行空心、下行实心）
   实测可同时切换；选项持久化到 localStorage */
const CANDLE_STYLES = {
  get solid() {                      // getter：实时取 UP/DOWN，随主题/加深自动更新
    return { upColor: UP, downColor: DOWN, borderVisible: false, borderWidth: 1,
             wickUpColor: UP, wickDownColor: DOWN, wickWidth: 1 };
  },
  get hollow() {
    return { upColor: 'rgba(0,0,0,0)', borderVisible: true,
             borderUpColor: UP, borderDownColor: DOWN, borderWidth: 1,
             wickUpColor: UP, wickDownColor: DOWN, wickWidth: 1,
             downColor: DOWN };      // 跌仍为实心（TV 经典空心样板）
  }
};
function candleStyleOpts(st) {
  return CANDLE_STYLES[st] || CANDLE_STYLES.solid;
}
const CLR = {
  bg: '#131722', text: '#c5cdd9', grid: '#1e2530', border: '#2a3142',
  ma5: '#ffffff', ma10: '#ffd166', ma20: '#c99bff', ma60: '#2ec27e',
  rsi: '#4a9eff', avg: '#ffd166', cross: '#5b6678', dim: '#7a8699'
};
const MA_DEF = [['ma5', 5, CLR.ma5], ['ma10', 10, CLR.ma10], ['ma20', 20, CLR.ma20], ['ma60', 60, CLR.ma60]];

const TV = {
  built: false, syncing: false, mode: null,
  main: null, vol: null, rsi: null,
  candle: null, area: null, avg: null, volS: null, rsiS: null,
  ma: {}, maVals: {}, rsiVals: [],
  rows: [], dec: 2, prevClose: null, volMul: 1,
  baseLine: null, ro: null,
  measure: { active: false, pts: [] },
  brush: { active: false, strokes: [], canvas: null, ctx: null, drawing: false, cur: null },
  // 趋势线（TradingView Alt+T 同款交互）：lines 按「代码」持久化，锚点存 {t:时间, price, i:索引}
  trend: {
    active: false, lines: [], canvas: null, ctx: null,
    pending: null, cur: null, sel: null, hover: null, drag: null, code: null,
    anchorPx: null, downPx: null, moved: false,
  }
};

function mainSeries() { return TV.mode === 'minute' ? TV.area : TV.candle; }

function tvPanes() {
  const list = [[TV.main, '#tvMain'], [TV.vol, '#tvVol']];
  if (!$('#tvRsi').hidden) list.push([TV.rsi, '#tvRsi']);
  return list;
}

function tvCommonOpts() {
  const LC = window.LightweightCharts;
  return {
    layout: {
      background: { type: 'solid', color: CLR.bg },
      textColor: CLR.text, fontSize: 11.5,
      fontFamily: '"JetBrains Mono", "Trebuchet MS", Consolas, "Microsoft YaHei", -apple-system, sans-serif',
      attributionLogo: false
    },
    grid: {
      vertLines: { color: CLR.grid, style: 0 },
      horzLines: { color: CLR.grid, style: 0 }
    },
    rightPriceScale: { borderColor: CLR.border, minimumWidth: 78, scaleMargins: { top: 0.14, bottom: 0.08 } },
    leftPriceScale: { visible: false },
    timeScale: {
      borderColor: CLR.border, rightOffset: 8, barSpacing: 9.5, minBarSpacing: 0.6,
      lockVisibleTimeRangeOnResize: true, timeVisible: false, secondsVisible: false
    },
    watermark: { visible: false },
    crosshair: {
      mode: LC.CrosshairMode.Normal,
      vertLine: { color: CLR.cross, width: 1, style: 2, labelBackgroundColor: CLR.crossBg || '#2a2e39' },
      horzLine: { color: CLR.cross, width: 1, style: 2, labelBackgroundColor: CLR.crossBg || '#2a2e39' }
    },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false, axisPressedMouseMove: { time: true, price: true } },
    handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: true, price: true } },
    localization: { locale: 'zh-CN' }
  };
}

function buildTv() {
  if (TV.built) return true;
  const LC = window.LightweightCharts;
  if (!LC || !$('#tvMain')) return false;
  const base = tvCommonOpts();

  TV.main = LC.createChart($('#tvMain'), {
    ...base,
    watermark: {
      visible: true,
      fontSize: 42,
      horzAlign: 'center',
      vertAlign: 'center',
      color: CLR.wm || 'rgba(209,212,220,0.055)',
      fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif',
      fontStyle: 'bold',
      text: ''
    }
  });
  TV.vol = LC.createChart($('#tvVol'), {
    ...base,
    rightPriceScale: { ...base.rightPriceScale, scaleMargins: { top: 0.24, bottom: 0 } }
  });
  TV.rsi = LC.createChart($('#tvRsi'), {
    ...base,
    rightPriceScale: { visible: true, borderColor: CLR.border, minimumWidth: 78, scaleMargins: { top: 0.15, bottom: 0.15 } }
  });

  // 主图：TradingView 风格蜡烛（红涨绿跌；含实时最新价虚线）
  TV.candle = TV.main.addCandlestickSeries({
    ...CANDLE_STYLES.solid,
    priceLineVisible: true,
    priceLineWidth: 1,
    priceLineColor: CLR.dim,
    priceLineStyle: 2
  });
  // 若用户上次选了「空心 K」或换主题，立即套用
  if (S.candleStyle && S.candleStyle !== 'solid') {
    TV.candle.applyOptions(candleStyleOpts(S.candleStyle));
  }
  // 主图：分时（红涨绿跌：上行红、下行绿；渐变填充）
  TV.area = TV.main.addBaselineSeries({
    baseValue: { type: 'price', price: 0 },
    topLineColor: UP, topFillColor1: 'rgba(242,54,69,.22)', topFillColor2: 'rgba(242,54,69,.02)',
    bottomLineColor: DOWN, bottomFillColor1: 'rgba(8,153,129,.02)', bottomFillColor2: 'rgba(8,153,129,.22)',
    lineWidth: 2, priceLineVisible: true, priceLineColor: CLR.dim, priceLineStyle: 2
  });
  TV.avg = TV.main.addLineSeries({
    color: CLR.avg, lineWidth: 1.2, priceLineVisible: false,
    lastValueVisible: false, crosshairMarkerVisible: false
  });
  MA_DEF.forEach(([k, n, c]) => {
    TV.ma[k] = TV.main.addLineSeries({
      color: c, lineWidth: 1.5, priceLineVisible: false,
      lastValueVisible: false, crosshairMarkerVisible: false
    });
  });

  // 成交量：TradingView 半透明柱状图
  TV.volS = TV.vol.addHistogramSeries({
    priceFormat: { type: 'custom', minMove: 1, formatter: v => fmtVol(v).replace(/股$/, '') },
    priceLineVisible: false, lastValueVisible: false
  });
  // RSI：TradingView 紫色曲线 + 70/50/30 参考虚线 + 固定合理刻度防止 100.00 顶边裁切
  TV.rsiS = TV.rsi.addLineSeries({
    color: CLR.rsi, lineWidth: 1.8, priceLineVisible: false, lastValueVisible: true,
    priceFormat: { type: 'custom', minMove: 0.01, formatter: v => (v == null || isNaN(v) ? '' : (+v).toFixed(1)) },
    autoscaleInfoProvider: () => ({ priceRange: { minValue: 15, maxValue: 85 } })
  });
  [
    [70, 'rgba(242,54,69,0.45)', true],
    [50, 'rgba(120,123,134,0.30)', false],
    [30, 'rgba(8,153,129,0.45)', true]
  ].forEach(([lv, col, showLbl]) => TV.rsiS.createPriceLine({
    price: lv, color: col, lineWidth: 1, lineStyle: 2, axisLabelVisible: showLbl, title: ''
  }));

  [TV.main, TV.vol, TV.rsi].forEach(c => {
    c.timeScale().subscribeVisibleLogicalRangeChange(r => {
      if (!r || TV.syncing) return;
      TV.syncing = true;
      tvPanes().forEach(([o]) => {
        if (o && o !== c) { try { o.timeScale().setVisibleLogicalRange(r); } catch (e) { } }
      });
      TV.syncing = false;
      if (TV.measure && TV.measure.pts.length) renderMeasure();
      if (TV.brush && TV.brush.strokes.length) renderBrush();
      if (TV.trend && TV.trend.lines.length) renderTrend();
    });
    c.subscribeCrosshairMove(p => onTvCrosshair(p, c));
  });

  // K线测量：在主图上监听点击，记录两点并绘制
  TV.main.subscribeClick(onTvClick);

  TV.ro = new ResizeObserver(() => tvResize());
  TV.ro.observe($('#klBox'));
  initBrush();
  initTrend();
  restorePaneHeights();
  setupPaneSeps();
  TV.built = true;
  applyChartTheme();
  return true;
}

function tvResize() {
  if (!TV.built) return;
  tvPanes().forEach(([chart, sel]) => {
    const el = $(sel);
    if (!chart || !el) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (w > 0 && h > 0) chart.applyOptions({ width: w, height: h });
  });
  if (TV.measure && TV.measure.pts.length) renderMeasure();
  resizeBrush();
  if (TV.brush && TV.brush.strokes.length) renderBrush();
  resizeTrend();
  if (TV.trend && TV.trend.lines.length) renderTrend();
  syncPaneSeps();
}

/* ---- 窗格高度手动拖动（主图 / VOL / RSI 之间） ---- */
function savePaneHeights() {
  const g = ['#tvMain', '#tvVol', '#tvRsi'].map(sel => { const el = $(sel); return el ? (parseFloat(el.style.flexGrow) || 0) : 0; });
  try { localStorage.setItem('kp_pane_grow', JSON.stringify(g)); } catch (_) {}
}
function restorePaneHeights() {
  try {
    const g = JSON.parse(localStorage.getItem('kp_pane_grow') || 'null');
    if (Array.isArray(g) && g.length === 3 && g.every(v => v >= 40)) {
      ['#tvMain', '#tvVol', '#tvRsi'].forEach((sel, i) => { const el = $(sel); if (el && g[i]) el.style.flexGrow = g[i]; });
    }
  } catch (_) {}
}
function syncPaneSeps() {
  const volEl = $('#tvVol'), rsiEl = $('#tvRsi');
  const s0 = $('#klSep0'), s1 = $('#klSep1');
  if (s0) s0.style.display = (volEl && !volEl.hidden) ? '' : 'none';
  if (s1) s1.style.display = (volEl && !volEl.hidden && rsiEl && !rsiEl.hidden) ? '' : 'none';
}
function setupPaneSeps() {
  [['#klSep0', '#tvMain', '#tvVol'], ['#klSep1', '#tvVol', '#tvRsi']].forEach(([sepSel, aSel, bSel]) => {
    const sep = $(sepSel);
    if (!sep || sep.dataset.bound) return;
    sep.dataset.bound = '1';
    sep.addEventListener('mousedown', e => {
      e.preventDefault();
      const A = $(aSel), B = $(bSel);
      if (!A || !B || A.hidden || B.hidden) return;
      // 拖动前把所有可见窗格的 flexGrow 统一快照为当前像素高度，保证 px 语义一致
      const visible = ['#tvMain', '#tvVol', '#tvRsi']
        .map(sel => $(sel)).filter(el => el && !el.hidden && el.offsetHeight > 0);
      visible.forEach(el => { el.style.flexGrow = el.offsetHeight; });
      const hA = A.offsetHeight, hB = B.offsetHeight;
      const startY = e.clientY;
      sep.classList.add('dragging');
      const move = ev => {
        const dy = ev.clientY - startY;
        const nA = Math.max(60, hA + dy), nB = Math.max(60, hB - dy);
        A.style.flexGrow = nA; B.style.flexGrow = nB;
        tvResize();
      };
      const up = () => {
        sep.classList.remove('dragging');
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', up);
        savePaneHeights();
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
    });
  });
}
/* ---- 图表全屏（浏览器 Fullscreen API，兜底 CSS fixed） ---- */
function toggleChartFs() {
  const box = $('#klBox');
  if (!box) return;
  if (document.fullscreenElement) {
    try { document.exitFullscreen(); } catch (e) { setKlBoxFs(false); }
  } else if (box.requestFullscreen) {
    box.requestFullscreen().catch(() => setKlBoxFs(!box.classList.contains('kl-box-fs')));
  } else {
    setKlBoxFs(!box.classList.contains('kl-box-fs'));
  }
}
function setKlBoxFs(on) {
  const box = $('#klBox'); if (!box) return;
  box.classList.toggle('kl-box-fs', !!on);
  const b = $('#klFsBtn'); if (b) b.classList.toggle('active', !!on);
  setTimeout(tvResize, 60);
}
document.addEventListener('fullscreenchange', () => {
  const b = $('#klFsBtn'); if (b) b.classList.toggle('active', !!document.fullscreenElement);
  setTimeout(tvResize, 60);
});

function formatTimeLabel(d) {
  if (typeof d === 'number' && d > 1e9) {
    const dt = new Date(d * 1000);
    return String(dt.getMonth() + 1).padStart(2, '0') + '-' +
           String(dt.getDate()).padStart(2, '0') + ' ' +
           String(dt.getHours()).padStart(2, '0') + ':' +
           String(dt.getMinutes()).padStart(2, '0');
  }
  return String(d || '');
}

function tvBaseDate(s) {
  const m = String(s || '').match(/(\d{4})\D?(\d{2})\D?(\d{2})/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

function tvMinuteTs(b, hm) {
  const p = String(hm || '').split(':');
  const hh = parseInt(p[0], 10) || 0, mm = parseInt(p[1], 10) || 0;
  return Math.floor(Date.UTC(b.y, b.m - 1, b.d, hh, mm, 0) / 1000);
}

function tvSetBaseLine(price) {
  if (TV.baseLine) { try { TV.area.removePriceLine(TV.baseLine); } catch (e) { } TV.baseLine = null; }
  if (price == null) return;
  TV.baseLine = TV.area.createPriceLine({
    price, color: CLR.dim, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: '昨收'
  });
}

/* 主渲染入口（沿用原名，所有调用点不变） */
function drawChart() {
  if (!S.kdata || !buildTv()) return;
  const d = S.kdata;
  const isMinute = d.type === 'minute';
  const isHour = ['h4', 'h6', 'h8'].includes(d.type);
  const isCandle = !isMinute;
  const box = $('#klBox');
  box.classList.toggle('mode-minute', isMinute);
  $('#tvRsi').hidden = isMinute;
  // 最下方可见的窗格才显示时间轴
  TV.main.applyOptions({ timeScale: { visible: false } });
  TV.vol.applyOptions({ timeScale: { visible: isMinute || isHour } });
  TV.rsi.applyOptions({ timeScale: { visible: isCandle } });

  if (!d.data || !d.data.length) {
    console.warn('[kline] no data to draw', S.cur, S.period, d);
    $('#klNoData').textContent = d.note || (isMinute ? t('kl.nodata.minute') : t('kl.nodata'));
    $('#klNoData').hidden = false;
    TV.candle.setData([]); TV.area.setData([]); TV.avg.setData([]);
    Object.values(TV.ma).forEach(s => s.setData([]));
    TV.volS.setData([]); TV.rsiS.setData([]);
    TV.rows = []; TV.timeIdx = new Map();
    $('#klLegend').textContent = '';
    try { TV.main.priceScale().applyOptions({ autoScale: true }); } catch (e) {}
    try { TV.vol.priceScale().applyOptions({ autoScale: true }); } catch (e) {}
    try { TV.rsi.priceScale().applyOptions({ autoScale: true }); } catch (e) {}
    tvResize();
    return;
  }
  $('#klNoData').hidden = true;

  const meta = metaOf(S.cur) || {};
  const mk = meta.market || 'a';
  // TradingView 风格中央水印（代码 · 周期）
  const bareCode = String(S.cur || '').replace(/^(sh|sz|bj|hk|us|idx_|hf_|nf_|fx_)/i, '').toUpperCase();
  const pdNames = { day: '1D', week: '1W', month: '1M', year: '1Y', h4: '4H', h6: '6H', h8: '8H', minute: '1m' };
  const wmText = bareCode ? (bareCode + ' · ' + (pdNames[d.type] || '1D')) : '';
  try { TV.main.applyOptions({ watermark: { visible: !!wmText, text: wmText, color: CLR.wm || 'rgba(209,212,220,0.055)' } }); } catch (e) {}
  TV.volMul = (mk === 'a' || isETF(S.cur, meta.name)) ? 100 : 1;   // A股/ETF K线成交量单位是「手」
  const rows = d.data;
  const idxMap = new Map();

  if (isMinute) {
    const pc = d.prevClose || rows[0].p;
    TV.prevClose = pc;
    TV.dec = pc < 10 ? 3 : 2;
    const b = tvBaseDate(d.date);
    const line = [], vols = [], avgs = [];
    let prevT = 0, prevV = 0, acc = 0;
    rows.forEach((k, i) => {
      let ts = tvMinuteTs(b, k.t);
      if (ts <= prevT) ts = prevT + 60;
      prevT = ts;
      line.push({ time: ts, value: k.p });
      const dv = Math.max(0, (k.v || 0) - prevV);
      prevV = k.v || 0;
      vols.push({ time: ts, value: dv * TV.volMul, color: k.p >= pc ? UP_FILL : DOWN_FILL });
      acc += k.p;
      avgs.push({ time: ts, value: acc / (i + 1) });
      idxMap.set(i, i);
    });
    TV.mode = 'minute';
    TV.candle.setData([]);
    TV.candle.applyOptions({ visible: false });
    Object.values(TV.ma).forEach(s => { s.setData([]); s.applyOptions({ visible: false }); });
    TV.area.applyOptions({
      visible: true, baseValue: { type: 'price', price: pc },
      priceFormat: { type: 'price', precision: TV.dec, minMove: Math.pow(10, -TV.dec) }
    });
    TV.avg.applyOptions({ visible: true });
    TV.area.setData(line);
    TV.avg.setData(avgs);
    TV.volS.setData(vols);
    TV.rsiS.setData([]);
    const minLine = line.reduce((b, c, i) => c.value < line[b].value ? i : b, 0);
    TV.area.setMarkers([{
      time: line[minLine].time, position: 'belowBar', color: '#2563eb',
      shape: 'arrowUp', text: '低', size: 2
    }]);
    tvSetBaseLine(pc);
    TV.main.priceScale().applyOptions({ autoScale: true });

    const hm = ts => {
      const dt = new Date(ts * 1000);
      return String(dt.getUTCHours()).padStart(2, '0') + ':' + String(dt.getUTCMinutes()).padStart(2, '0');
    };
    [TV.main, TV.vol, TV.rsi].forEach(c => c.applyOptions({
      timeScale: { timeVisible: true, secondsVisible: false, tickMarkFormatter: ts => hm(ts) },
      localization: { locale: 'zh-CN', timeFormatter: ts => hm(ts) }
    }));
  } else {
    let lo = Infinity;
    rows.forEach(k => { lo = Math.min(lo, k.l); });
    TV.dec = lo < 10 ? 3 : 2;
    const candles = [], vols = [];
    rows.forEach((k, i) => {
      candles.push({ time: k.d, open: k.o, high: k.h, low: k.l, close: k.c });
      vols.push({ time: k.d, value: (k.v || 0) * TV.volMul, color: k.c >= k.o ? UP_FILL : DOWN_FILL });
      idxMap.set(i, i);
    });
    TV.maVals = {};
    const maClrKeys = ['ma5', 'ma10', 'ma20', 'ma60'];
    MA_DEF.forEach(([key, defN], idx) => {
      const n = Math.max(1, Math.min(999, (S.maPeriods && S.maPeriods[idx]) || defN));
      const arr = ma(rows, n);
      TV.maVals[key] = arr;
      TV.maVals['_p' + key] = n;   // 图例显示实际周期
      const pts = [];
      arr.forEach((v, i) => { if (v != null) pts.push({ time: rows[i].d, value: v }); });
      TV.ma[key].applyOptions({ visible: S.showMA && rows.length > n, color: CLR[maClrKeys[idx]] });
      TV.ma[key].setData(pts);
    });
    const rP = Math.max(2, Math.min(999, S.rsiPeriod || 10));
    const rArr = rsi(rows, rP);
    TV.rsiVals = rArr;
    TV.rsiPeriodUsed = rP;
    TV.rsiS.applyOptions({ color: CLR.rsi });
    // 保留所有时间点的占位，让 RSI 副图的 time scale 与主图完全一致，避免滚动错位
    const rPts = [];
    rArr.forEach((v, i) => { rPts.push({ time: rows[i].d, value: v }); });

    TV.mode = 'candle';
    TV.prevClose = null;
    TV.area.setData([]);
    TV.avg.setData([]);
    TV.area.applyOptions({ visible: false });
    TV.avg.applyOptions({ visible: false });
    const lastBar = candles[candles.length - 1];
    const lastUp = lastBar ? (lastBar.close >= lastBar.open) : true;
    TV.candle.applyOptions({
      visible: true,
      priceLineColor: lastUp ? UP : DOWN,
      priceFormat: { type: 'price', precision: TV.dec, minMove: Math.pow(10, -TV.dec) }
    });
    tvSetBaseLine(null);
    TV.candle.setData(candles);
    TV.volS.setData(vols);
    TV.rsiS.setData(rPts);
    // 清除杂乱的蓝色大箭头，保持 TradingView 干净纯正的盘面视野
    TV.candle.setMarkers([]);
    [TV.main, TV.vol, TV.rsi].forEach(c => c.applyOptions({
      timeScale: {
        timeVisible: isHour, secondsVisible: false,
        tickMarkFormatter: t => {
          if (typeof t === 'number' && t > 1e9) {
            const dt = new Date(t * 1000);
            return String(dt.getMonth() + 1).padStart(2, '0') + '-' +
                   String(dt.getDate()).padStart(2, '0') + ' ' +
                   String(dt.getHours()).padStart(2, '0');
          }
          return (t && String(t).length >= 10 ? String(t).slice(5) : String(t || ''));
        }
      },
      localization: {
        locale: 'zh-CN',
        timeFormatter: t => {
          if (typeof t === 'number' && t > 1e9) {
            const dt = new Date(t * 1000);
            return String(dt.getMonth() + 1).padStart(2, '0') + '-' +
                   String(dt.getDate()).padStart(2, '0') + ' ' +
                   String(dt.getHours()).padStart(2, '0') + ':' +
                   String(dt.getMinutes()).padStart(2, '0');
          }
          return String(t || '');
        }
      }
    }));
    TV.main.priceScale().applyOptions({ autoScale: true });
    TV.vol.priceScale().applyOptions({ autoScale: true });
    TV.rsi.priceScale().applyOptions({ autoScale: true });
  }

  TV.rows = rows;
  TV.timeIdx = idxMap;
  tvResize();
  tvFit();
  tvUpdateInfo(rows.length - 1, null, null);
  // 给浏览器一次回流机会，确保容器尺寸正确后再最终校正
  requestAnimationFrame(() => { tvResize(); tvFit(); if (TV.measure.pts.length) renderMeasure(); if (TV.brush.strokes.length) renderBrush(); if (TV.trend.lines.length) renderTrend(); });
  if (TV.measure.pts.length) renderMeasure();
  if (TV.brush.strokes.length) renderBrush();
  if (TV.trend.lines.length) renderTrend();
}

/* 初始可视区间：日K 默认看最近 120 根，分时铺满；同时重置价格轴到自动缩放 */
function tvFit() {
  if (!TV.built || !TV.rows.length) return;
  const n = TV.rows.length;
  const from = TV.mode === 'minute' ? -1 : Math.max(0, n - 120) - 0.5;
  const to = n + (TV.mode === 'minute' ? 1 : 3);
  TV.syncing = true;
  tvPanes().forEach(([c]) => { try { c.timeScale().setVisibleLogicalRange({ from, to }); } catch (e) { } });
  TV.syncing = false;
  try { TV.main.priceScale().applyOptions({ autoScale: true }); } catch (e) {}
  try { TV.vol.priceScale().applyOptions({ autoScale: true }); } catch (e) {}
  try { TV.rsi.priceScale().applyOptions({ autoScale: true }); } catch (e) {}
  if (TV.trend && TV.trend.lines.length) renderTrend();
}

/* K线测量器：点击两点，测出涨跌额 / 涨跌幅 / 区间范围 */
function onTvClick(param) {
  if (!TV.measure.active || !TV.rows.length) return;
  if (!param || param.logical == null || !param.point) return;
  const n = TV.rows.length;
  const i = Math.max(0, Math.min(n - 1, Math.round(param.logical)));
  const price = mainSeries().coordinateToPrice(param.point.y);
  if (price == null || isNaN(price)) return;
  const row = TV.rows[i];
  const timeLabel = TV.mode === 'minute' ? (row.t || '') : formatTimeLabel(row.d);
  TV.measure.pts.push({ i, price, timeLabel });
  if (TV.measure.pts.length >= 2) {
    TV.measure.active = false;
    const btn = $('#klMeasure'); if (btn) btn.classList.remove('active');
  }
  renderMeasure();
}

function toggleMeasure(forceOff) {
  const btn = $('#klMeasure');
  const cursorBtn = $('#toolCursor');
  if (TV.measure.active || forceOff) {
    TV.measure.active = false; TV.measure.pts = [];
    if (btn) btn.classList.remove('active');
    if (cursorBtn) cursorBtn.classList.add('active');
  } else {
    // 进入测量模式时自动关闭笔刷 / 趋势线
    if (TV.brush && TV.brush.active) toggleBrush(true);
    if (TV.trend && TV.trend.active) toggleTrend(true);
    TV.measure.active = true; TV.measure.pts = [];
    if (btn) btn.classList.add('active');
    if (cursorBtn) cursorBtn.classList.remove('active');
  }
  renderMeasure();
}

function clearMeasureDom() {
  const old = $('#klMeasureSvg'); if (old) old.remove();
  const lab = $('#klMeasureLabel'); if (lab) lab.remove();
}

/* K线笔刷：在图表上自由绘制线条，锚定时间-价格坐标，随缩放平移 */
function initBrush() {
  const cv = $('#klBrushCanvas');
  if (!cv || TV.brush.canvas === cv) return;
  TV.brush.canvas = cv;
  TV.brush.ctx = cv.getContext('2d');
  resizeBrush();

  const down = e => {
    if (!TV.brush.active) return;
    e.preventDefault();
    const p = brushPoint(e);
    if (!p) return;
    TV.brush.drawing = true;
    TV.brush.cur = { pts: [p] };
  };
  const move = e => {
    if (!TV.brush.active || !TV.brush.drawing || !TV.brush.cur) return;
    e.preventDefault();
    const p = brushPoint(e);
    if (!p) return;
    TV.brush.cur.pts.push(p);
    drawBrushStroke(TV.brush.cur, true);
  };
  const up = () => {
    if (!TV.brush.drawing || !TV.brush.cur) return;
    if (TV.brush.cur.pts.length > 1) TV.brush.strokes.push(TV.brush.cur);
    TV.brush.drawing = false;
    TV.brush.cur = null;
    renderBrush();
  };

  cv.addEventListener('mousedown', down);
  cv.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  cv.addEventListener('touchstart', e => down(e.touches[0] || e), { passive: false });
  cv.addEventListener('touchmove', e => move(e.touches[0] || e), { passive: false });
  window.addEventListener('touchend', up);
}

function resizeBrush() {
  const cv = $('#klBrushCanvas');
  const box = $('#klBox');
  if (!cv || !box) return;
  const r = box.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.floor(r.width * dpr));
  cv.height = Math.max(1, Math.floor(r.height * dpr));
  cv.style.width = r.width + 'px';
  cv.style.height = r.height + 'px';
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function brushPoint(e) {
  const box = $('#klBox');
  if (!box || !TV.rows.length) return null;
  const boxR = box.getBoundingClientRect();
  const x = (e.clientX || 0) - boxR.left;
  const y = (e.clientY || 0) - boxR.top;
  if (x < 0 || y < 0 || x > boxR.width || y > boxR.height) return null;
  return { x, y };
}

function drawBrushStroke(stroke, transient) {
  if (!TV.brush.ctx || !stroke || !stroke.pts.length) return;
  const ctx = TV.brush.ctx;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = transient ? 2.2 : 2;
  ctx.strokeStyle = transient ? 'rgba(255, 107, 53, 0.95)' : 'rgba(255, 107, 53, 0.90)';
  ctx.beginPath();
  let first = true;
  for (const p of stroke.pts) {
    if (first) { ctx.moveTo(p.x, p.y); first = false; }
    else { ctx.lineTo(p.x, p.y); }
  }
  ctx.stroke();
  ctx.restore();
}

function renderBrush() {
  if (!TV.brush.ctx) return;
  const cv = TV.brush.canvas;
  TV.brush.ctx.clearRect(0, 0, cv.width / (window.devicePixelRatio || 1), cv.height / (window.devicePixelRatio || 1));
  for (const s of TV.brush.strokes) drawBrushStroke(s, false);
  if (TV.brush.cur && TV.brush.cur.pts.length) drawBrushStroke(TV.brush.cur, true);
  updateBrushUndoState();
}

function toggleBrush(forceOff) {
  const btn = $('#klBrush');
  const cv = $('#klBrushCanvas');
  const cursorBtn = $('#toolCursor');
  if (TV.brush.active || forceOff) {
    TV.brush.active = false;
    if (btn) btn.classList.remove('active');
    if (cv) cv.classList.remove('active');
    if (cursorBtn) cursorBtn.classList.add('active');
  } else {
    // 进入笔刷模式时自动关闭测量器 / 趋势线，避免冲突
    if (TV.measure && TV.measure.active) toggleMeasure(true);
    if (TV.trend && TV.trend.active) toggleTrend(true);
    TV.brush.active = true;
    if (btn) btn.classList.add('active');
    if (cursorBtn) cursorBtn.classList.remove('active');
    if (cv) { cv.hidden = false; cv.classList.add('active'); resizeBrush(); renderBrush(); }
  }
}

function clearBrush() {
  TV.brush.strokes = []; TV.brush.cur = null; TV.brush.drawing = false;
  if (TV.brush.ctx) {
    const cv = TV.brush.canvas;
    TV.brush.ctx.clearRect(0, 0, cv.width / (window.devicePixelRatio || 1), cv.height / (window.devicePixelRatio || 1));
  }
}

function undoBrush() {
  if (TV.brush.drawing && TV.brush.cur) {
    TV.brush.drawing = false;
    TV.brush.cur = null;
    renderBrush();
    updateBrushUndoState();
    return;
  }
  if (!TV.brush.strokes.length) return;
  TV.brush.strokes.pop();
  updateBrushUndoState();
  renderBrush();
}

function updateBrushUndoState() {
  const btn = $('#klBrushUndo');
  if (!btn) return;
  const n = (TV.brush.strokes.length || 0) + (TV.trend.lines.length || 0);
  btn.disabled = (n === 0);
}

/* ================= K线「趋势线」（Trendline，对齐 TradingView Alt+T） =================
   · 画线：按住拖 / 或点一下起点再点终点；时间自动吸附最近 K 线，价格在 开/高/低/收 8px 内磁吸
   · 选中：点线即选中 → 拖端点单独调整、拖线体整体平移（按整根 K 线吸附）
   · 删除：Delete / Backspace；Esc 取消当前线 → 再按退出工具；撤销按钮 / Ctrl+Z 回退上一笔
   · 持久化：按代码存 localStorage，锚点存「时间 + 价格 + 索引」，换周期 / 隔天打开都还在
   ================================================================================ */
const TREND_KEY = 'kp_trend';
const TREND_MAX_PER_CODE = 40;
const TREND_HIT_PX = 7;        // 线体命中半径
const TREND_HANDLE_PX = 9;     // 端点手柄命中半径
const TREND_SNAP_PX = 8;       // OHLC 磁吸半径
const TREND_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Arial", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';

function trendIsDark() {
  const root = document.documentElement;
  return (root.dataset.theme || 'dark') !== 'light';
}
function trendColor(selected) {
  if (selected) return trendIsDark() ? '#7dd3fc' : '#0ea5e9';
  return trendIsDark() ? '#4f8ef7' : '#2563eb';
}
function trendHandleFill() { return trendIsDark() ? '#131722' : '#ffffff'; }

function trendStore() {
  try { return JSON.parse(localStorage.getItem(TREND_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function persistTrend() {
  const code = TV.trend.code || S.cur;
  if (!code) return;
  const all = trendStore();
  if (TV.trend.lines.length) {
    all[code] = TV.trend.lines.slice(-TREND_MAX_PER_CODE).map(l => ({
      a: { t: l.a.t, price: l.a.price, i: l.a.i },
      b: { t: l.b.t, price: l.b.price, i: l.b.i },
    }));
  } else {
    delete all[code];
  }
  try { localStorage.setItem(TREND_KEY, JSON.stringify(all)); } catch (e) {}
}
// 切标的时载入该标的的趋势线；锚点时间在当前窗口里找不到就退回保存时的索引
function loadTrend() {
  const code = S.cur || '';
  if (TV.trend.code === code && TV.trend.lines.length) return;
  TV.trend.code = code;
  TV.trend.lines = []; TV.trend.sel = null; TV.trend.pending = null;
  TV.trend.cur = null; TV.trend.hover = null; TV.trend.drag = null;
  const rows = TV.rows || [];
  const saved = (code && trendStore()[code]) || [];
  const fix = p => {
    if (!p || p.price == null) return null;
    let i = rows.findIndex(r => r.d === p.t);
    if (i < 0) i = Math.max(0, Math.min(Math.max(0, rows.length - 1), p.i | 0));
    return { t: (rows[i] && rows[i].d) || p.t, price: +p.price, i };
  };
  saved.forEach((l, k) => {
    const a = fix(l && l.a), b = fix(l && l.b);
    if (!a || !b) return;
    TV.trend.lines.push({ id: 'tl' + k + '_' + Math.random().toString(36).slice(2, 7), a, b });
  });
  renderTrend();
}

function trendGeom() {
  const box = $('#klBox'), mainEl = $('#tvMain');
  if (!box || !mainEl) return null;
  const boxR = box.getBoundingClientRect(), mainR = mainEl.getBoundingClientRect();
  if (!boxR.width || !mainR.width) return null;
  return {
    boxR, w: boxR.width, h: boxR.height,
    offX: mainR.left - boxR.left, offY: mainR.top - boxR.top,
    paneW: mainR.width, paneH: mainR.height,
  };
}
// 逻辑索引 → 主图内 x（用可视区间两端做参照，LC 自己算；越界也不会返回 null）
function trendLogicalX(li, g) {
  const ts = TV.main && TV.main.timeScale();
  if (!ts) return null;
  const vr = ts.getVisibleLogicalRange();
  if (vr && vr.to > vr.from) {
    try {
      const c0 = ts.logicalToCoordinate(vr.from), c1 = ts.logicalToCoordinate(vr.to);
      if (c0 != null && c1 != null && c1 !== c0) {
        return c0 + (li - vr.from) * (c1 - c0) / (vr.to - vr.from) + g.offX;
      }
    } catch (e) { }
  }
  let c = null;
  try { c = ts.logicalToCoordinate(li); } catch (e) { }
  return c == null ? null : c + g.offX;
}
function trendXY(pt, g) {
  const ms = mainSeries();
  if (!ms || !pt) return null;
  // 锚点索引可能因数据窗口滑动而失效：能用时间找回就找回
  let li = pt.i | 0;
  const rows = TV.rows;
  if (pt.t != null && rows.length) {
    const at = rows[Math.max(0, Math.min(rows.length - 1, li))];
    if (!at || at.d !== pt.t) {
      const f = rows.findIndex(r => r.d === pt.t);
      if (f >= 0) li = f;
    }
  }
  const x = trendLogicalX(li, g);
  let y = null;
  try { y = ms.priceToCoordinate(pt.price); } catch (e) { }
  if (x == null || y == null) return null;
  return { x, y: y + g.offY, li };
}

// 屏幕坐标 → 锚点（时间吸附 K 线，价格 OHLC 磁吸）
function trendPointAt(clientX, clientY) {
  const g = trendGeom();
  if (!g || !TV.rows.length) return null;
  const x = clientX - g.boxR.left, y = clientY - g.boxR.top;
  if (x < g.offX || y < g.offY || x > g.offX + g.paneW || y > g.offY + g.paneH) return null;
  const ts = TV.main.timeScale(), ms = mainSeries();
  let li = null;
  try { li = ts.coordinateToLogical(x - g.offX); } catch (e) { }
  const i = Math.max(0, Math.min(TV.rows.length - 1, Math.round(li == null ? TV.rows.length - 1 : li)));
  const row = TV.rows[i];
  if (!row) return null;
  let price = null;
  try { price = ms.coordinateToPrice(y - g.offY); } catch (e) { }
  if (price == null || isNaN(price)) return null;
  let best = null;
  [row.o, row.h, row.l, row.c].forEach(v => {
    if (v == null) return;
    let cy = null;
    try { cy = ms.priceToCoordinate(v); } catch (e) { }
    if (cy == null) return;
    const d = Math.abs(cy - (y - g.offY));
    if (d <= TREND_SNAP_PX && (!best || d < best.d)) best = { d, v };
  });
  if (best) price = best.v;
  return { t: row.d, price, i, px: { x, y } };
}

const tDist = (x1, y1, x2, y2) => Math.hypot(x1 - x2, y1 - y2);
function tSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (!len2) return tDist(px, py, x1, y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return tDist(px, py, x1 + t * dx, y1 + t * dy);
}

function trendHit(clientX, clientY) {
  const g = trendGeom();
  if (!g || !TV.rows.length) return null;
  const x = clientX - g.boxR.left, y = clientY - g.boxR.top;
  for (let k = TV.trend.lines.length - 1; k >= 0; k--) {   // 后画的在上层，优先命中
    const l = TV.trend.lines[k];
    const pa = trendXY(l.a, g), pb = trendXY(l.b, g);
    if (!pa || !pb) continue;
    if (tDist(x, y, pa.x, pa.y) <= TREND_HANDLE_PX) return { id: l.id, kind: 'a' };
    if (tDist(x, y, pb.x, pb.y) <= TREND_HANDLE_PX) return { id: l.id, kind: 'b' };
    if (tSegDist(x, y, pa.x, pa.y, pb.x, pb.y) <= TREND_HIT_PX) return { id: l.id, kind: 'body' };
  }
  return null;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function renderTrend() {
  const cv = TV.trend.canvas, ctx = TV.trend.ctx;
  const g = trendGeom();
  if (!cv || !ctx || !g) return;
  const T = TV.trend;
  // 有线就常显（换标的/重开页面后依然可见），工具态才吃鼠标事件
  cv.hidden = !(T.active || T.lines.length > 0);
  cv.classList.toggle('active', !!T.active);
  ctx.clearRect(0, 0, g.w, g.h);
  if (!TV.rows.length || !TV.main || !mainSeries()) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(g.offX, g.offY, g.paneW, g.paneH);
  ctx.clip();

  const paint = (a, b, o) => {
    const pa = trendXY(a, g), pb = trendXY(b, g);
    if (!pa || !pb) return;
    const col = trendColor(o.sel || o.preview);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = o.sel ? 2.6 : (o.hover ? 2.2 : 1.7);
    ctx.lineCap = 'round';
    if (o.preview) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // 端点：选中时画成空心手柄（可拖），否则实心小点
    [[pa, 1], [pb, 1]].forEach(([p]) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, o.sel ? 5 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = o.sel ? trendHandleFill() : col;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = col;
      ctx.stroke();
    });
    // 选中/预览时给一个斜率标签（涨跌幅 + 区间根数）
    if (o.sel || o.preview) {
      const pct = a.price ? (b.price - a.price) / a.price * 100 : 0;
      const bars = Math.abs((pb.li != null ? pb.li : b.i) - (pa.li != null ? pa.li : a.i)) + 1;
      const txt = (pct > 0 ? '+' : '') + pct.toFixed(2) + '% · ' + bars + SL(' 根', ' bars');
      ctx.font = '600 12px ' + TREND_FONT;
      const tw = ctx.measureText(txt).width + 16;
      const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
      let bx = mx - tw / 2, by = my - 30;
      bx = Math.max(g.offX + 4, Math.min(g.offX + g.paneW - tw - 4, bx));
      by = Math.max(g.offY + 4, Math.min(g.offY + g.paneH - 26, by));
      ctx.fillStyle = trendIsDark() ? 'rgba(15,23,42,.88)' : 'rgba(255,255,255,.94)';
      roundRectPath(ctx, bx, by, tw, 22, 6);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = pct > 0 ? '#ff4d4f' : (pct < 0 ? '#0ecb81' : col);   // 红涨绿跌
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + 8, by + 12);
    }
    ctx.restore();
  };

  T.lines.forEach(l => paint(l.a, l.b, { sel: T.sel === l.id, hover: T.hover === l.id }));
  if (T.pending && T.cur) paint(T.pending, T.cur, { preview: true });
  ctx.restore();
}

function resizeTrend() {
  const cv = $('#klTrendCanvas'), box = $('#klBox');
  if (!cv || !box) return;
  const r = box.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.floor(r.width * dpr));
  cv.height = Math.max(1, Math.floor(r.height * dpr));
  cv.style.width = r.width + 'px';
  cv.style.height = r.height + 'px';
  cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}

function addTrendLine(a, b) {
  const T = TV.trend;
  T.lines.push({ id: 'tl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), a, b });
  if (T.lines.length > TREND_MAX_PER_CODE) T.lines.splice(0, T.lines.length - TREND_MAX_PER_CODE);
  T.sel = T.lines[T.lines.length - 1].id;
  persistTrend();
  updateBrushUndoState();
  showTrendHint();
}

function deleteTrendLine(id) {
  const T = TV.trend;
  const n = T.lines.length;
  T.lines = T.lines.filter(l => l.id !== id);
  if (T.lines.length === n) return false;
  if (T.sel === id) T.sel = null;
  persistTrend();
  updateBrushUndoState();
  renderTrend();
  return true;
}

function trendUndo() {
  const T = TV.trend;
  if (T.pending) { T.pending = null; T.cur = null; renderTrend(); return true; }
  if (!T.lines.length) return false;
  const last = T.lines.pop();
  if (T.sel === last.id) T.sel = null;
  persistTrend();
  updateBrushUndoState();
  renderTrend();
  return true;
}

/* 撤销按钮：先回退笔刷，没有笔刷再回退趋势线 */
function undoDrawing() {
  if (TV.trend.active && TV.trend.lines.length) { trendUndo(); return; }
  if (TV.brush.strokes.length) { undoBrush(); return; }
  if (TV.trend.lines.length) { trendUndo(); }
}

function showTrendHint() {
  const h = $('#klTrendHint');
  if (!h) return;
  h.textContent = TV.trend.pending
    ? SL('再点一下确定终点（Esc 取消）', 'Click again to set the end point (Esc to cancel)')
    : SL('趋势线：拖动或点击两点画线 · 点线可选中 · Alt+T 退出', 'Trendline: drag or click two points · click a line to select · Alt+T to exit');
  h.hidden = !TV.trend.active;
}

function setTrendCursor(hovering) {
  const box = $('#klBox');
  if (box) box.classList.toggle('kl-trend-hot', !!hovering);
}

function toggleTrend(forceOff) {
  const T = TV.trend;
  const btn = $('#klTrend'), cv = $('#klTrendCanvas'), cursorBtn = $('#toolCursor');
  const off = forceOff || T.active;
  if (off) {
    T.active = false; T.pending = null; T.cur = null;
    if (btn) btn.classList.remove('active');
    if (cursorBtn) cursorBtn.classList.add('active');
    if (cv) cv.classList.remove('active');
    setTrendCursor(false);
  } else {
    // 工具互斥：进趋势线就关掉测量 / 笔刷
    if (TV.measure && TV.measure.active) toggleMeasure(true);
    if (TV.brush && TV.brush.active) toggleBrush(true);
    T.active = true;
    if (btn) btn.classList.add('active');
    if (cursorBtn) cursorBtn.classList.remove('active');
    if (cv) { cv.hidden = false; cv.classList.add('active'); resizeTrend(); }
  }
  showTrendHint();
  renderTrend();
}

function initTrend() {
  const cv = $('#klTrendCanvas');
  if (!cv || TV.trend.canvas === cv) return;
  TV.trend.canvas = cv;
  TV.trend.ctx = cv.getContext('2d');
  resizeTrend();

  // 画线：mousedown 落第一点，mousemove 预览，mouseup 完成（拖动 / 两点点击都支持）
  window.addEventListener('mousedown', e => {
    const T = TV.trend;
    if (!T.active) return;
    const p = trendPointAt(e.clientX, e.clientY);
    if (!p) return;
    e.preventDefault(); e.stopPropagation();
    T.downPx = { x: e.clientX, y: e.clientY };
    if (T.pending) {
      if (tDist(p.px.x, p.px.y, T.anchorPx.x, T.anchorPx.y) < 4) return;   // 原地再点＝忽略，避免 0 长度线
      const a = T.pending, b = { t: p.t, price: p.price, i: p.i };
      T.pending = null; T.cur = null;
      addTrendLine(a, b);
      renderTrend();
      return;
    }
    T.pending = { t: p.t, price: p.price, i: p.i };
    T.anchorPx = p.px;
    T.cur = { t: p.t, price: p.price, i: p.i };
    showTrendHint();
    renderTrend();
  }, true);

  window.addEventListener('mousemove', e => {
    const T = TV.trend;
    if (T.drag) { onTrendDrag(e); return; }
    if (T.active) {
      const p = trendPointAt(e.clientX, e.clientY);
      if (T.pending) {
        if (p) { T.cur = { t: p.t, price: p.price, i: p.i }; renderTrend(); }
      } else if (!!p !== !!T.hover) { /* 工具态不做悬停高亮 */ }
      return;
    }
    // 非工具态：悬停到线上给个手型提示（只有真的压线才改光标，不影响图表操作）
    if (!T.lines.length) { if (T.hover) { T.hover = null; renderTrend(); } return; }
    const hit = trendHit(e.clientX, e.clientY);
    const id = hit ? hit.id : null;
    if (id !== T.hover) { T.hover = id; setTrendCursor(!!id); renderTrend(); }
  });

  window.addEventListener('mouseup', e => {
    const T = TV.trend;
    if (T.drag) { onTrendDrag(e); T.drag = null; persistTrend(); return; }
    if (!T.active || !T.pending || !T.downPx) return;
    const dp = tDist(e.clientX, e.clientY, T.downPx.x, T.downPx.y);
    T.downPx = null;
    if (dp < 5) return;                       // 单击：保留 pending，等第二次点击
    const p = trendPointAt(e.clientX, e.clientY);
    if (!p) return;
    if (tDist(p.px.x, p.px.y, T.anchorPx.x, T.anchorPx.y) < 4) return;
    const a = T.pending;
    T.pending = null; T.cur = null;
    addTrendLine(a, { t: p.t, price: p.price, i: p.i });
    renderTrend();
  });

  // 非工具态下「点到线上」：捕获阶段拦下来，变成选中 / 拖动，其它点击照常交给图表
  const box = $('#klBox');
  if (box) {
    box.addEventListener('mousedown', e => {
      const T = TV.trend;
      if (T.active || !T.lines.length) return;
      const hit = trendHit(e.clientX, e.clientY);
      if (!hit) return;
      e.preventDefault(); e.stopPropagation();
      const line = T.lines.find(l => l.id === hit.id);
      const p = trendPointAt(e.clientX, e.clientY);
      if (!line || !p) return;
      T.sel = hit.id;
      T.drag = {
        id: hit.id, kind: hit.kind, start: { i: p.i, price: p.price },
        orig: { a: { ...line.a }, b: { ...line.b } },
      };
      renderTrend();
    }, true);
  }
  // 捕获阶段：必须抢在 document 上的全局 keydown（Esc 关面板）之前处理
  window.addEventListener('keydown', e => {
    if ($('#klPanel').hidden) return;
    const T = TV.trend;
    const tag = ((e.target && e.target.tagName) || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    // Alt+T：开关趋势线（TradingView 同款快捷键）
    if (e.altKey && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      toggleTrend();
      return;
    }
    if (typing) return;
    if (e.key === 'Escape') {
      if (T.pending) { e.preventDefault(); e.stopImmediatePropagation(); T.pending = null; T.cur = null; showTrendHint(); renderTrend(); return; }
      if (T.sel) { e.preventDefault(); e.stopImmediatePropagation(); T.sel = null; renderTrend(); return; }
      if (T.active) { e.preventDefault(); e.stopImmediatePropagation(); toggleTrend(true); return; }
      return;   // 都没命中：交回全局 Esc（关面板）
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && T.sel) {
      e.preventDefault();
      e.stopImmediatePropagation();
      deleteTrendLine(T.sel);
    }
  }, true);
}

// 拖动：端点单独走，线体整体平移（按整根 K 线吸附，价格保留原偏移）
function onTrendDrag(e) {
  const T = TV.trend, d = T.drag;
  if (!d) return;
  const line = T.lines.find(l => l.id === d.id);
  const p = trendPointAt(e.clientX, e.clientY);
  if (!line || !p) return;
  if (d.kind === 'body') {
    const di = p.i - d.start.i;
    const dp = p.price - d.start.price;
    const mk = (o) => {
      const idx = Math.max(0, Math.min(TV.rows.length - 1, o.i + di));
      const row = TV.rows[idx];
      return { t: row ? row.d : o.t, price: o.price + dp, i: idx };
    };
    line.a = mk(d.orig.a);
    line.b = mk(d.orig.b);
  } else {
    line[d.kind] = { t: p.t, price: p.price, i: p.i };
  }
  renderTrend();
}

function renderMeasure() {
  if (!TV.built || !$('#klBox')) return;
  clearMeasureDom();
  const pts = TV.measure.pts;
  if (!pts.length) return;

  const box = $('#klBox'), mainEl = $('#tvMain');
  if (!box || !mainEl) return;
  const boxR = box.getBoundingClientRect();
  const mainR = mainEl.getBoundingClientRect();
  const offX = mainR.left - boxR.left;
  const offY = mainR.top - boxR.top;
  const ts = TV.main.timeScale();
  const ms = mainSeries();
  const coord = pts.map(p => {
    const x = ts.logicalToCoordinate(p.i);
    const y = ms.priceToCoordinate(p.price);
    return { x: x == null ? null : offX + x, y: y == null ? null : offY + y, raw: p };
  });
  const dec = TV.dec;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.id = 'klMeasureSvg';
  svg.setAttribute('class', 'kl-measure-svg');
  svg.setAttribute('width', boxR.width);
  svg.setAttribute('height', boxR.height);

  const up = coord.length < 2 ? true : (coord[1].raw.price >= coord[0].raw.price);
  const color = up ? UP : DOWN;

  coord.forEach(c => {
    if (c.x == null || c.y == null) return;
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('cx', c.x); dot.setAttribute('cy', c.y);
    dot.setAttribute('r', 4.5);
    dot.setAttribute('fill', color);
    dot.setAttribute('stroke', '#fff'); dot.setAttribute('stroke-width', 1.5);
    svg.appendChild(dot);
  });

  if (coord.length >= 2 &&
      coord[0].x != null && coord[1].x != null && coord[0].y != null && coord[1].y != null) {
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', coord[0].x); line.setAttribute('y1', coord[0].y);
    line.setAttribute('x2', coord[1].x); line.setAttribute('y2', coord[1].y);
    line.setAttribute('stroke', color); line.setAttribute('stroke-width', 1.8);
    line.setAttribute('stroke-dasharray', '6 3');
    svg.appendChild(line);
  }
  box.appendChild(svg);

  // 信息卡
  const lab = document.createElement('div');
  lab.id = 'klMeasureLabel';
  lab.className = 'kl-measure-label';
  const p1 = coord[0].raw, p2 = coord.length > 1 ? coord[1].raw : null;
  if (p2) {
    const diff = p2.price - p1.price;
    const pct = p1.price ? diff / p1.price * 100 : 0;
    const sgn = v => (v >= 0 ? '+' : '');
    const col = v => (v > 0 ? UP : (v < 0 ? DOWN : CLR.text));
    const span = Math.abs(p2.i - p1.i) + 1;
    lab.innerHTML =
      `<div class="mm-h" style="color:${color}">测量 · ${up ? '上涨' : '下跌'}</div>` +
      `<div class="mm-r">涨跌额 <b style="color:${col(diff)}">${sgn(diff)}${diff.toFixed(dec)}</b></div>` +
      `<div class="mm-r">涨跌幅 <b style="color:${col(diff)}">${sgn(pct)}${pct.toFixed(2)}%</b></div>` +
      `<div class="mm-r">起点 ${p1.timeLabel} · <b>${p1.price.toFixed(dec)}</b></div>` +
      `<div class="mm-r">终点 ${p2.timeLabel} · <b>${p2.price.toFixed(dec)}</b></div>` +
      `<div class="mm-r mm-dim">区间 ${span} 根K线 · ESC 清除</div>`;
  } else {
    lab.innerHTML =
      `<div class="mm-h" style="color:${color}">测量中…</div>` +
      `<div class="mm-r">起点 ${p1.timeLabel} · <b>${p1.price.toFixed(dec)}</b></div>` +
      `<div class="mm-r mm-dim">再点第二点完成测量（ESC 取消）</div>`;
  }
  box.appendChild(lab);

  // 定位信息卡（尽量靠近两点中点，但不出框）
  requestAnimationFrame(() => {
    const lr = lab.getBoundingClientRect();
    let lx, ly;
    if (coord.length >= 2 && coord[0].x != null && coord[1].x != null) {
      lx = (coord[0].x + coord[1].x) / 2 - lr.width / 2;
      ly = (coord[0].y + coord[1].y) / 2 - lr.height - 12;
    } else {
      lx = (coord[0].x == null ? boxR.width / 2 : coord[0].x) + 12;
      ly = (coord[0].y == null ? 40 : coord[0].y) + 12;
    }
    lx = Math.max(4, Math.min(boxR.width - lr.width - 4, lx));
    ly = Math.max(4, Math.min(boxR.height - lr.height - 4, ly));
    lab.style.left = lx + 'px';
    lab.style.top = ly + 'px';
  });
}

function onTvCrosshair(param, src) {
  if (!TV.rows.length) return;
  const n = TV.rows.length;
  const hasPoint = !!(param && param.point && param.time != null);
  let i = n - 1;
  if (hasPoint && param.logical != null) i = Math.max(0, Math.min(n - 1, Math.round(param.logical)));

  // 同步其它窗格的十字光标
  if (!TV.syncing) {
    TV.syncing = true;
    const pairs = [
      [TV.main, TV.mode === 'minute' ? TV.area : TV.candle],
      [TV.vol, TV.volS],
      [TV.rsi, TV.rsiS]
    ];
    pairs.forEach(([c, s]) => {
      if (!c || c === src || !s) return;
      try {
        if (!hasPoint) c.clearCrosshairPosition();
        else c.setCrosshairPosition(Number.NEGATIVE_INFINITY, param.time, s);
      } catch (e) { }
    });
    TV.syncing = false;
  }

  const paneSel = src === TV.main ? '#tvMain' : (src === TV.vol ? '#tvVol' : '#tvRsi');
  tvUpdateInfo(i, hasPoint ? param.point : null, paneSel);
}

function tvUpdateInfo(i, point, paneSel) {
  const rows = TV.rows;
  const k = rows[i];
  const tip = $('#klTip');
  if (!k) { if (tip) tip.hidden = true; return; }
  const dec = TV.dec;
  const f = v => (v == null ? '—' : (+v).toFixed(dec));
  const sgn = v => (v >= 0 ? '+' : '');
  const col = v => (v > 0 ? UP : (v < 0 ? DOWN : CLR.text));
  let legend = '', tipHtml = '';
  const label = (s, c) => `<span style="color:${c || CLR.text}">${s}</span>`;

  if (TV.mode === 'minute') {
    const pc = TV.prevClose || k.p;
    const pct = pc ? (k.p - pc) / pc * 100 : 0;
    let acc = 0;
    for (let j = 0; j <= i; j++) acc += rows[j].p;
    const avg = acc / (i + 1);
    const totalVol = (k.v || 0) * TV.volMul;
    legend = label(k.t, CLR.text) + ' ' +
      label('价', CLR.dim) + ' ' + label(f(k.p), col(pct)) + ' ' +
      label(`${sgn(pct)}${pct.toFixed(2)}%`, col(pct)) + ' ' +
      label('昨收', CLR.dim) + ' ' + label(f(pc), CLR.text) + ' ' +
      label('均价', CLR.avg) + ' ' + label(f(avg), CLR.avg) + ' ' +
      label('总量', CLR.dim) + ' ' + label(fmtVol(totalVol), CLR.text);
    tipHtml = `<b style="color:${col(pct)}">${sgn(pct)}${pct.toFixed(2)}%</b>`;
  } else {
    const ch = k.o ? (k.c - k.o) / k.o * 100 : 0;
    const prev = rows[i - 1];
    const dayPct = prev && prev.c ? (k.c - prev.c) / prev.c * 100 : ch;
    const mv = key => (TV.maVals[key] && TV.maVals[key][i] != null ? TV.maVals[key][i].toFixed(dec) : '—');
    const rv = TV.rsiVals ? TV.rsiVals[i] : null;
    const rc = rv == null ? CLR.text : (rv >= 70 ? UP : (rv <= 30 ? DOWN : CLR.text));
    const vol = (k.v || 0) * TV.volMul;
    const timeLabel = formatTimeLabel(k.d);
    const pctColor = col(dayPct);
    const line1 =
      `<span class="kl-lg-t">${timeLabel}</span>` +
      `<span class="kl-lg-kv"><i>O</i><b style="color:${pctColor}">${f(k.o)}</b></span>` +
      `<span class="kl-lg-kv"><i>H</i><b style="color:${pctColor}">${f(k.h)}</b></span>` +
      `<span class="kl-lg-kv"><i>L</i><b style="color:${pctColor}">${f(k.l)}</b></span>` +
      `<span class="kl-lg-kv"><i>C</i><b style="color:${pctColor}">${f(k.c)}</b></span>` +
      `<span class="kl-lg-pct" style="color:${pctColor};background:${dayPct >= 0 ? 'rgba(242,54,69,0.14)' : 'rgba(8,153,129,0.14)'}">${sgn(dayPct)}${dayPct.toFixed(2)}%</span>` +
      `<span class="kl-lg-kv"><i>VOL</i><b>${fmtVol(vol)}</b></span>`;
    const mp = k2 => (TV.maVals && TV.maVals['_p' + k2]) || MA_DEF.find(d => d[0] === k2)[1];
    const maChip = (k2, c) => `<span class="kl-lg-ma"><em style="background:${c}"></em>MA${mp(k2)} <b style="color:${c}">${mv(k2)}</b></span>`;
    const line2 =
      maChip('ma5', CLR.ma5) + maChip('ma10', CLR.ma10) + maChip('ma20', CLR.ma20) + maChip('ma60', CLR.ma60) +
      `<span class="kl-lg-ma"><em style="background:${CLR.rsi}"></em>RSI(${TV.rsiPeriodUsed || S.rsiPeriod || 10}) <b style="color:${rc}">${rv != null ? rv.toFixed(1) : '—'}</b></span>`;
    legend = `<div class="kl-lg-r1">${line1}</div><div class="kl-lg-r2">${line2}</div>`;
    tipHtml = `<b style="color:${col(dayPct)}">${sgn(dayPct)}${dayPct.toFixed(2)}%</b>`;
  }

  $('#klLegend').innerHTML = legend;

  if (!tip) return;
  if (!point || !paneSel) { tip.hidden = true; return; }
  const boxEl = $('#klBox'), paneEl = $(paneSel);
  if (!boxEl || !paneEl) { tip.hidden = true; return; }
  const box = boxEl.getBoundingClientRect(), pr = paneEl.getBoundingClientRect();
  const px = pr.left - box.left + point.x, py = pr.top - box.top + point.y;
  tip.innerHTML = tipHtml;
  tip.hidden = false;
  let left = px + 18;
  if (left + 200 > box.width) left = px - 210;
  tip.style.left = Math.max(4, left) + 'px';
  tip.style.top = Math.max(6, Math.min(box.height - 130, py - 50)) + 'px';
}

/* ------------------------------------------------ 搜索 / 添加 */
let searchTimer = null;
async function doSearch(q) {
  if (!q.trim()) { $('#searchResult').innerHTML = ''; return; }
  let list;
  if (await detectBackend()) {
    const d = await api('/api/search?q=' + encodeURIComponent(q.trim()));
    list = (d.data || []).filter(x => ['a', 'etf', 'hk', 'us'].includes(x.cat));
    list.forEach(x => { x.cat = normalizeMarket(x.code, x.cat); });
  } else {
    list = searchLocal(q);
  }
  if (!list.length) { $('#searchResult').innerHTML = '<div class="hint" style="padding:10px">没搜到，换个关键词试试</div>'; return; }
  $('#searchResult').innerHTML = list.map(x => {
    const has = S.stocks.some(s => s.code === x.code);
    return `<div class="sr-item" data-code="${x.code}" data-name="${x.name}" data-mk="${x.cat}">
      <span class="sr-n">${tw(x.name)}</span>
      <span class="sr-c">${x.code.replace(/^(sh|sz|bj|hk|us)/, '')}</span>
      <span class="mk ${x.cat}">${MK_LABEL[x.cat] || x.cat}</span>
      <span class="sr-add">${has ? '已在自选' : '＋ 添加'}</span>
    </div>`;
  }).join('');
}

/* 顶部全局搜索：结果下拉，点击后添加（如需要）并打开 K 线 */
async function doGlobalSearch(q) {
  const box = $('#globalSearchResult');
  if (!q) { box.hidden = true; box.innerHTML = ''; return; }
  let list;
  if (await detectBackend()) {
    const d = await api('/api/search?q=' + encodeURIComponent(q));
    list = (d.data || []).filter(x => ['a', 'etf', 'hk', 'us'].includes(x.cat));
    list.forEach(x => { x.cat = normalizeMarket(x.code, x.cat); });
  } else {
    list = searchLocal(q);
  }
  if (!list.length) { box.innerHTML = '<div class="gs-empty">未找到相关股票</div>'; box.hidden = false; return; }

  const local = S.stocks.filter(s =>
    (s.name || '').toLowerCase().includes(q.toLowerCase()) ||
    (s.code || '').toLowerCase().includes(q.toLowerCase())
  ).slice(0, 5);

  const html = [];
  if (local.length) {
    html.push('<div class="gs-group">当前自选</div>');
    local.forEach(s => html.push(`
      <div class="gs-item" data-code="${s.code}" data-name="${s.name || ''}" data-mk="${s.market || 'a'}" data-action="open">
        <span class="gs-n">${tw(s.name || '—')}</span>
        <span class="gs-c">${s.code.replace(/^(sh|sz|bj|hk|us)/, '')}</span>
        <span class="mk ${s.market || 'a'}">${MK_LABEL[s.market || 'a'] || s.market}</span>
        <span class="gs-act">查看</span>
      </div>`));
  }
  if (list.length) {
    html.push('<div class="gs-group">全市场</div>');
    list.slice(0, 10).forEach(x => {
      const has = S.stocks.some(s => s.code === x.code);
      html.push(`
      <div class="gs-item" data-code="${x.code}" data-name="${x.name}" data-mk="${x.cat}" data-action="${has ? 'open' : 'add'}">
        <span class="gs-n">${tw(x.name)}</span>
        <span class="gs-c">${x.code.replace(/^(sh|sz|bj|hk|us)/, '')}</span>
        <span class="mk ${x.cat}">${MK_LABEL[x.cat] || x.cat}</span>
        <span class="gs-act">${has ? '查看' : '＋ 添加'}</span>
      </div>`);
    });
  }
  box.innerHTML = html.join('');
  box.hidden = false;
}

/* ------------------------------------------------ 导入 */
async function doImport() {
  const text = $('#impText').value.trim();
  const msg = $('#impMsg');
  if (!text) { msg.className = 'imp-msg err'; msg.textContent = '请先粘贴股票代码'; return; }
  const mode = document.querySelector('input[name=impMode]:checked').value;
  msg.className = 'imp-msg'; msg.textContent = '正在识别代码…';
  let got;
  if (await detectBackend()) {
    const d = await api('/api/resolve?codes=' + encodeURIComponent(text));
    got = d.data || [];
  } else {
    got = resolveLocal(text);
  }
  if (!got.length) { msg.className = 'imp-msg err'; msg.textContent = '一个都没识别出来，检查下代码格式'; return; }

  if (mode === 'replace') S.stocks = [];
  let added = 0;
  got.forEach(x => {
    if (!S.stocks.some(s => s.code === x.code)) { S.stocks.push(x); added++; }
  });
  got.forEach(x => { x.market = normalizeMarket(x.code, x.market); });
  await saveWatchlist();
  const by = { a: 0, hk: 0, us: 0 };
  got.forEach(x => {
    const m = x.market || 'a';
    if (by[m] !== undefined) by[m]++;
  });
  msg.className = 'imp-msg ok';
  msg.textContent = `识别 ${got.length} 只，新增 ${added} 只（A股 ${by.a} / 港股 ${by.hk} / 美股 ${by.us}）`;
  refresh();
}

/* ------------------------------------------------ 事件绑定 */
// ── Tabs: ripple effect + long-press drag reorder ──────────────────
  function createRipple(e, tab) {
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const rect = tab.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
    tab.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }

  let _editMode = false;
  function setEditMode(on) {
    _editMode = on;
    document.querySelector('#tabsWrap')?.classList.toggle('edit-mode', on);
    document.querySelector('#tabsEditBtn')?.classList.toggle('active', on);
    try { localStorage.setItem(LS.editMode, on ? '1' : '0'); } catch (_) {}
  }

  let _dragTab, _dragClone, _dragOverTab, _longPressTimer, _longPressActive, _pointerId;

  function applyTabOrder() {
    let order;
    try { order = JSON.parse(localStorage.getItem(LS.tabOrder) || 'null'); } catch (_) { order = null; }
    if (!order || !Array.isArray(order)) return;
    const wraps = document.querySelectorAll('.tabs-row');
    wraps.forEach(row => {
      const tabs = Array.from(row.querySelectorAll('.tab'));
      const keyMap = {};
      tabs.forEach(t => { const k = t.dataset.key; if (k) keyMap[k] = t; });
      const ordered = order.filter(k => keyMap[k]).map(k => keyMap[k]).concat(tabs.filter(t => !t.dataset.key || !order.includes(t.dataset.key)));
      ordered.forEach(tab => row.appendChild(tab));
    });
  }

  function saveTabOrder() {
    const wraps = document.querySelectorAll('.tabs-row');
    const orders = [];
    wraps.forEach(row => {
      const tabs = row.querySelectorAll('.tab');
      const keys = [];
      tabs.forEach(t => { if (t.dataset.key) keys.push(t.dataset.key); });
      orders.push(...keys);
    });
    try { localStorage.setItem(LS.tabOrder, JSON.stringify(orders)); } catch (_) {}
  }

  function onTabPointerDown(e) {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    if (!_editMode) return;
    e.preventDefault();
    _dragTab = tab;
    _pointerId = e.pointerId;
    _longPressActive = false;
    const row = tab.closest('.tabs-row');
    tab.setPointerCapture(e.pointerId);
    _longPressTimer = setTimeout(() => {
      _longPressActive = true;
      // create clone
      _dragClone = tab.cloneNode(true);
      _dragClone.classList.add('drag-clone');
      _dragClone.style.position = 'fixed';
      _dragClone.style.left = e.clientX + 'px';
      _dragClone.style.top = e.clientY + 'px';
      _dragClone.style.pointerEvents = 'none';
      _dragClone.style.zIndex = '9999';
      document.body.appendChild(_dragClone);
      tab.classList.add('drag-source');
    }, 500);
  }

  function onTabPointerMove(e) {
    if (!_dragTab || !_longPressActive) return;
    e.preventDefault();
    if (_dragClone) {
      _dragClone.style.left = e.clientX + 'px';
      _dragClone.style.top = e.clientY + 'px';
    }
    // find target tab
    const tabs = Array.from(document.querySelectorAll('.tab:not(.drag-source)'));
    let target = null;
    for (const t of tabs) {
      const r = t.getBoundingClientRect();
      const cx = (r.left + r.right) / 2;
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        target = t; break;
      }
    }
    if (target !== _dragOverTab) {
      if (_dragOverTab) _dragOverTab.classList.remove('drag-over');
      _dragOverTab = target;
      if (target) target.classList.add('drag-over');
    }
  }

  function onTabPointerUp(e) {
    if (_longPressTimer) { clearTimeout(_longPressTimer); _longPressTimer = null; }
    if (!_dragTab) return;
    if (!_longPressActive) {
      _dragTab = null;
      return;
    }
    // swap positions
    if (_dragOverTab && _dragOverTab !== _dragTab) {
      const row = _dragTab.closest('.tabs-row');
      const dragRect = _dragTab.getBoundingClientRect();
      const targetRect = _dragOverTab.getBoundingClientRect();
      if (dragRect.left < targetRect.left) {
        _dragOverTab.after(_dragTab);
      } else {
        _dragOverTab.before(_dragTab);
      }
    }
    if (_dragClone) { _dragClone.remove(); _dragClone = null; }
    if (_dragOverTab) { _dragOverTab.classList.remove('drag-over'); _dragOverTab = null; }
    _dragTab?.classList.remove('drag-source');
    _dragTab = null;
    _longPressActive = false;
    saveTabOrder();
    renderTabs();
  }

  // Replace the old onclick handler
  $('#tabs').addEventListener('click', e => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    createRipple(e, tab);
    const view = tab.dataset.view;
    if (view) {
      S.view = view;
      renderTabs();
      showView(view);
      if (view === 'calendar') loadCalendar();
      if (view === 'news') loadNews();
      if (view === 'earnings') loadEarnings();
      if (view === 'signals') loadSignals();
      if (view === 'institutions') loadInstitutions();
      if (view === 'earnres') loadEarnRes();
      if (view === 'commodity') { renderCommodity(); refresh(); }
      if (view === 'xnews') loadXnews();
      if (view === 'wire24') loadWire24();
    } else {
      S.view = null;
      const prevMarket = S.market;
      S.market = tab.dataset.market;
      if (prevMarket === 'us' && S.market !== 'us') S.usSector = '';
      try { localStorage.setItem(LS.market, S.market); } catch (_) {}
      renderTabs(); renderTable();
      // 切换市场分类时若当前页有尚未拉取行情的标的，立即补拉一次
      if (fastQuoteCodes().some(c => !S.quotes[c])) refresh();
    }
  });

  // Edit mode button
  const _tabsEditBtn = $('#tabsEditBtn');
  if (_tabsEditBtn && !_tabsEditBtn._bound) {
    _tabsEditBtn._bound = true;
    _tabsEditBtn.addEventListener('click', () => setEditMode(!_editMode));
  }

  // Global drag listeners (only active in edit mode)
  document.addEventListener('pointerdown', onTabPointerDown);
  document.addEventListener('pointermove', onTabPointerMove);
  document.addEventListener('pointerup', onTabPointerUp);
  document.addEventListener('pointercancel', onTabPointerUp);


  function bind() {
  $('#btnRefresh').onclick = refresh;

  $('#filterInput').oninput = e => {
    const v = e.target.value;
    S.filter = v; renderTable(); warmVisibleKl();
    clearTimeout(searchTimer);
    if (!v.trim()) { $('#globalSearchResult').hidden = true; $('#globalSearchResult').innerHTML = ''; return; }
    searchTimer = setTimeout(() => doGlobalSearch(v.trim()), 220);
  };

  // 顶部全局搜索下拉交互
  const gsBox = $('#globalSearchResult');
  const gsInput = $('#filterInput');
  const hideGs = () => { gsBox.hidden = true; };
  const activeGsItem = () => gsBox.querySelector('.gs-item.active');
  const setActiveGs = (el) => {
    gsBox.querySelectorAll('.gs-item').forEach(i => i.classList.remove('active'));
    if (el) { el.classList.add('active'); el.scrollIntoView({ block: 'nearest' }); }
  };
  const moveGs = dir => {
    const items = [...gsBox.querySelectorAll('.gs-item')];
    if (!items.length) return;
    const cur = activeGsItem();
    let idx = cur ? items.indexOf(cur) : -1;
    idx = dir === 1 ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx - 1);
    setActiveGs(items[idx]);
  };
  const runGsItem = async el => {
    if (!el) return;
    const code = el.dataset.code, name = el.dataset.name, mk = el.dataset.mk;
    if (!S.stocks.some(s => s.code === code)) {
      S.stocks.push({ code, name, market: normalizeMarket(code, mk) });
      await saveWatchlist();
      renderTabs();
    }
    gsInput.value = '';
    S.filter = '';
    renderTable();
    hideGs();
    openKl(code);
  };
  gsBox.addEventListener('mousedown', e => e.preventDefault()); // 防止点击时输入框失焦
  gsBox.onclick = e => { const it = e.target.closest('.gs-item'); if (it) runGsItem(it); };
  gsInput.onkeydown = e => {
    if (gsBox.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); moveGs(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveGs(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); runGsItem(activeGsItem() || gsBox.querySelector('.gs-item')); }
    else if (e.key === 'Escape') { hideGs(); }
  };
  gsInput.onblur = () => { setTimeout(hideGs, 180); };
  gsInput.onfocus = () => { if (gsInput.value.trim() && gsBox.innerHTML) gsBox.hidden = false; };

  $('#refreshSel').onchange = e => {
    S.interval = parseInt(e.target.value, 10);
    try { localStorage.setItem(LS.interval, S.interval); } catch (_) {}
    restartTimer();
  };

  $('#btnTheme').onclick = () => {
    applyTheme(nextTheme());
  };

  // 市场信号：立即扫描
  $('#signalsRefresh').onclick = () => {
    refreshSignalsNow();
  };

  // 美股行业分类 chip 点击
  $('#usSectorBar').onclick = e => {
    const chip = e.target.closest('.sector-chip');
    if (!chip) return;
    S.usSector = chip.dataset.cat || '';
    $$('#usSectorBar .sector-chip').forEach(c => c.classList.toggle('active', c.dataset.cat === S.usSector));
    renderTable();
  };

  
  $$('.sortable').forEach(th => {
    th.onclick = () => {
      const k = th.dataset.key;
      if (S.sortKey === k) S.sortAsc = !S.sortAsc; else { S.sortKey = k; S.sortAsc = false; }
      $$('.sortable').forEach(x => x.classList.remove('sorted', 'asc'));
      th.classList.add('sorted'); if (S.sortAsc) th.classList.add('asc');
      try { localStorage.setItem(LS.sortKey, S.sortKey || ''); localStorage.setItem(LS.sortAsc, S.sortAsc ? '1' : '0'); } catch (_) {}
      renderTable(); warmVisibleKl();
    };
  });

  $('#tbody').onclick = async e => {
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      S.stocks = S.stocks.filter(s => s.code !== del.dataset.del);
      if (S.cur === del.dataset.del) closeKl();
      await saveWatchlist(); renderTable(); warmVisibleKl();
      return;
    }
    const tr = e.target.closest('tr[data-code]');
    if (tr) openKl(tr.dataset.code);
  };

  // 列表行：鼠标移入即预取 K 线，点击时基本命中后端缓存
  $('#tbody').addEventListener('mouseover', e => {
    const tr = e.target.closest('tr[data-code]');
    if (tr) prefetchKl(tr.dataset.code);
  });

  // 顶部常驻行情条：点击直接打开 K 线
  const topTk = $('#indexBar');
  if (topTk) {
    topTk.addEventListener('click', e => {
      const el = e.target.closest('.tk-item[data-code]');
      if (!el) return;
      const entry = INDEXES.find(i => i.code === el.dataset.code) || INDEX_TABLE_STOCKS.find(i => i.code === el.dataset.code);
      openKl(el.dataset.code, entry && entry.kcode);
    });
    topTk.addEventListener('mouseover', e => {
      const el = e.target.closest('.tk-item[data-code]');
      if (!el) return;
      const entry = INDEXES.find(i => i.code === el.dataset.code) || INDEX_TABLE_STOCKS.find(i => i.code === el.dataset.code);
      prefetchKl(el.dataset.code, entry && entry.kcode);
    });
  }

  // 市场广度条里的领涨 / 领跌：点击直达 K 线
  const msum = $('#marketSummary');
  if (msum) {
    msum.addEventListener('click', e => {
      const lead = e.target.closest('.ms-lead[data-code]');
      if (lead && lead.dataset.code) openKl(lead.dataset.code);
    });
  }

  // 美股盘前盘后条：点击期货或龙头股直达 K 线
  const uspp = $('#usPrePostBar');
  if (uspp) {
    uspp.addEventListener('click', e => {
      const it = e.target.closest('.uspp-item[data-code]');
      if (it && it.dataset.code) openKl(it.dataset.code);
    });
  }

  // 指数条：点击任意指数打开 K 线（海外指数经 kcode 代理）
  $('#indexSection').addEventListener('click', e => {
    const el = e.target.closest('.idx[data-code]');
    if (!el) return;
    const entry = INDEXES.find(i => i.code === el.dataset.code);
    if (entry) openKl(entry.code, entry.kcode);
  });

  // 指数卡片：鼠标移入即预取 K 线
  $('#indexSection').addEventListener('mouseover', e => {
    const el = e.target.closest('.idx[data-code]');
    if (!el) return;
    const entry = INDEXES.find(i => i.code === el.dataset.code);
    prefetchKl(el.dataset.code, entry && entry.kcode);
  });

  // 指数 tab 分类卡片网格：点击打开 K 线
  $('#indexGrid').addEventListener('click', e => {
    const el = e.target.closest('.idx[data-code]');
    if (!el) return;
    const entry = INDEX_TABLE_STOCKS.find(i => i.code === el.dataset.code);
    if (entry) openKl(entry.code, entry.kcode);
  });
  $('#indexGrid').addEventListener('mouseover', e => {
    const el = e.target.closest('.idx[data-code]');
    if (!el) return;
    const entry = INDEX_TABLE_STOCKS.find(i => i.code === el.dataset.code);
    prefetchKl(el.dataset.code, entry && entry.kcode);
  });

  // 大宗商品卡片：点击打开 K 线（新浪期货日K，周/月由服务端聚合）
  $('#commodityPanel').addEventListener('click', e => {
    const el = e.target.closest('.idx[data-code]');
    if (!el) return;
    openKl(el.dataset.code);
  });
  $('#commodityPanel').addEventListener('mouseover', e => {
    const el = e.target.closest('.idx[data-code]');
    if (!el) return;
    prefetchKl(el.dataset.code);
  });

  $('#klClose').onclick = closeKl;
  $('#klMask').onclick = closeKl;
  $$('.pbtn').forEach(b => {
    b.onclick = () => {
      $$('.pbtn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      S.period = b.dataset.period;
      loadKl();
    };
  });

  // 缩放/平移由 Lightweight Charts 内建接管，这里只处理复位与离场
  $('#klReset').onclick = tvFit;
  $('#indMA').onclick = e => toggleIndicator('ma', e.currentTarget);
  $('#indVol').onclick = e => toggleIndicator('vol', e.currentTarget);
  $('#indRsi').onclick = e => toggleIndicator('rsi', e.currentTarget);
  // K线样式样板：实心 / 空心（TradingView 样式选择器）
  const _cs = $('#candleStyle');
  if (_cs) {
    _cs.value = S.candleStyle || 'solid';
    _cs.onchange = () => {
      const st = _cs.value === 'hollow' ? 'hollow' : 'solid';
      S.candleStyle = st;
      try { localStorage.setItem(LS.candleStyle, st); } catch (_) {}
      if (TV.candle) TV.candle.applyOptions(candleStyleOpts(st));
    };
  }
  // 指标参数：恢复用户上次的 MA / RSI 周期
  try {
    const mp = JSON.parse(localStorage.getItem('kp_ma_periods') || 'null');
    if (Array.isArray(mp) && mp.length === 4 &&
        mp.every(v => Number.isInteger(+v) && +v >= 1 && +v <= 999)) {
      S.maPeriods = mp.map(v => +v);
    }
  } catch (_) {}
  try {
    const rp = parseInt(localStorage.getItem('kp_rsi_period'), 10);
    if (rp && rp >= 2 && rp <= 999) S.rsiPeriod = rp;
  } catch (_) {}
  try {
    const mc = JSON.parse(localStorage.getItem('kp_ma_colors') || 'null');
    if (Array.isArray(mc) && mc.length === 4) S.maColors = mc.map(v => (/^#[0-9a-fA-F]{6}$/.test(v || '') ? v.toUpperCase() : null));
  } catch (_) {}
  try {
    const rc = localStorage.getItem('kp_rsi_color') || '';
    if (/^#[0-9a-fA-F]{6}$/.test(rc)) S.rsiColor = rc.toUpperCase();
  } catch (_) {}
  $('#klMeasure').onclick = () => toggleMeasure();
  const _tb = $('#klTrend');
  if (_tb) _tb.onclick = () => toggleTrend();
  // ETF 持仓浮层：按钮开关 / 关闭 / 点击成份股看其 K 线
  const _hb = $('#klHoldingsBtn');
  if (_hb) _hb.onclick = () => toggleKlHoldings();
  // 指标参数：右键 MA / RSI 弹出设置浮层
  const _maB = $('#indMA');
  if (_maB) _maB.addEventListener('contextmenu', e => { e.preventDefault(); openIndPop(_maB, 'ma'); });
  const _rsB = $('#indRsi');
  if (_rsB) _rsB.addEventListener('contextmenu', e => { e.preventDefault(); openIndPop(_rsB, 'rsi'); });
  const _ip = $('#klIndPop');
  if (_ip) _ip.addEventListener('mousedown', e => e.stopPropagation());
  const _ia = $('#klIndApply');
  if (_ia) _ia.onclick = applyIndPop;
  const _ic = $('#klIndClose');
  if (_ic) _ic.onclick = () => { _ip.hidden = true; };
  const _ir = $('#klIndReset');
  if (_ir) _ir.onclick = resetIndPop;
  const _ib = $('#klIndBody');
  if (_ib) _ib.addEventListener('keydown', e => { if (e.key === 'Enter') applyIndPop(); });
  const _hc = $('#klHoldingsClose');
  if (_hc) _hc.onclick = closeKlHoldings;
  const _hl = $('#klHoldList');
  if (_hl) _hl.onclick = e => {
    const row = e.target.closest('.kl-hold-row');
    if (!row || !row.dataset.sym) return;
    closeKlHoldings();
    openKl('us' + row.dataset.sym);
  };
  $('#klBrush').onclick = () => toggleBrush();
  $('#klBrushUndo').onclick = () => undoDrawing();
  $('#klTheme').onclick = () => applyTheme(nextTheme());
  const _tsel = $('#klThemeSel');
  if (_tsel) _tsel.onchange = () => {
    applyTheme(_tsel.value);
  };
  $('#toolCursor').onclick = () => {
    if (TV.measure && TV.measure.active) toggleMeasure(true);
    if (TV.brush && TV.brush.active) toggleBrush(true);
    if (TV.trend && TV.trend.active) toggleTrend(true);
  };

  // 右侧标签页：自选 / 详情
  $$('.kl-rtab').forEach(tab => {
    tab.onclick = () => {
      $$('.kl-rtab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.rtab;
      $('#klRightWatch').hidden = target !== 'watchlist';
      $('#klRightDetail').hidden = target !== 'detail';
    };
  });

  // 右侧自选列表：点击切换股票
  $('#klWatchlist').onclick = e => {
    const item = e.target.closest('.kl-watch-item');
    if (!item) return;
    const idx = +item.dataset.idx;
    if (S.seq && S.seq[idx]) {
      const s = S.seq[idx];
      openKl(s.code, s.kcode);
    }
  };
  $('#klBox').addEventListener('dblclick', tvFit);
  $('#klBox').addEventListener('mouseleave', () => {
    $('#klTip').hidden = true;
    if (TV.rows && TV.rows.length) tvUpdateInfo(TV.rows.length - 1, null, null);
  });
  window.addEventListener('resize', () => { if (S.cur) tvResize(); });

  $('#klFullscreen').onclick = toggleKlFullscreen;
  $('#klFsBtn').onclick = toggleChartFs;
  $('#klPrev').onclick = () => gotoAdjacent(-1);
  $('#klNext').onclick = () => gotoAdjacent(1);

  $('#btnAdd').onclick = () => {
    $('#addDlg').hidden = false; $('#addMask').hidden = false;
    $('#searchInput').value = ''; $('#searchResult').innerHTML = '';
    setTimeout(() => $('#searchInput').focus(), 50);
  };
  $('#btnImport').onclick = () => {
    $('#impDlg').hidden = false; $('#impMask').hidden = false;
    $('#impMsg').textContent = '';
    setTimeout(() => $('#impText').focus(), 50);
  };
  const closeDlg = k => {
    $('#' + k + 'Dlg').hidden = true; $('#' + k + 'Mask').hidden = true;
  };
  $$('[data-close]').forEach(b => b.onclick = () => closeDlg(b.dataset.close));
  $('#addMask').onclick = () => closeDlg('add');
  $('#impMask').onclick = () => closeDlg('imp');

  $('#searchInput').oninput = e => {
    clearTimeout(searchTimer);
    const v = e.target.value;
    searchTimer = setTimeout(() => doSearch(v), 220);
  };
  $('#searchResult').onclick = async e => {
    const it = e.target.closest('.sr-item');
    if (!it) return;
    const code = it.dataset.code;
    if (S.stocks.some(s => s.code === code)) return;
    S.stocks.push({ code, name: it.dataset.name, market: normalizeMarket(code, it.dataset.mk) });
    await saveWatchlist();
    it.querySelector('.sr-add').textContent = '已添加 ✓';
    refresh();
  };

  $('#impDo').onclick = doImport;

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
  if (TV.measure && TV.measure.active) { toggleMeasure(true); return; }
  if (TV.brush && TV.brush.active) { toggleBrush(true); return; }
  if (TV.trend && TV.trend.active) { toggleTrend(true); return; }
  if (!$('#klPanel').hidden) closeKl();
  closeDlg('add'); closeDlg('imp');
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const hasBrush = TV.brush && (TV.brush.active || TV.brush.strokes.length);
      const hasTrend = TV.trend && (TV.trend.active || TV.trend.lines.length || TV.trend.pending);
      if (hasBrush || hasTrend) { e.preventDefault(); undoDrawing(); }
    } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        e.preventDefault();
        const fi = $('#filterInput');
        if (fi) { fi.focus(); fi.select(); }
      }
    } else if (!$('#klPanel').hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      e.preventDefault();
      gotoAdjacent(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  // 标签页切到后台时暂停轮询，回到前台立即同步行情与当前活动资讯视图
  document.addEventListener('visibilitychange', () => {
    S.paused = document.hidden;
    if (!document.hidden) {
      refresh();
      if (S.view === 'news') loadNews(true);
      else if (S.view === 'signals') loadSignals(true);
      else if (S.view === 'earnres') { loadEarnRes(true); refreshEarnResReactions(); }
      else if (S.view === 'xnews') loadXnews(true);
      else if (S.view === 'usann') loadUsann(true);
      else if (S.view === 'wire24') loadWire24(true);
    }
    restartTimer();
  });
  // 恢复 Tab 排序 & 编辑模式
  applyTabOrder();
  try {
    _editMode = localStorage.getItem(LS.editMode) === '1';
  } catch (_) {}
}

/* ------------------------------------------------ 启动 */
(async function init() {
  // 恢复偏好（v195 默认：深蓝财经终端）
  let theme = 'blue';
  try { theme = localStorage.getItem(LS.theme) || 'blue'; } catch (e) {}
  // 一次性迁移：升级到 v195 时默认展示专业财经深色终端风格；之后手动切换的选择永远优先
  try {
    if (!localStorage.getItem('kp_theme_v195')) {
      theme = 'blue';
      localStorage.setItem('kp_theme_v195', '1');
    }
  } catch (e) {}
  applyTheme(theme);

  try {
    const iv = parseInt(localStorage.getItem(LS.interval), 10);
    if ([0, 1000, 3000, 5000, 10000].indexOf(iv) >= 0) S.interval = iv;
  } catch (e) {}
  try {
    const mk = localStorage.getItem(LS.market);
    if (mk === 'etf' || mk === 'pick') {
      S.market = 'all';   // 已移除的分类回落到全部
      try { localStorage.setItem(LS.market, 'all'); } catch (_) {}
    } else if (mk && ['all', 'a', 'hk', 'us', 'index', 'div', 'etf'].includes(mk)) {
      S.market = mk;
    }
  } catch (e) {}
try {
      const sk = localStorage.getItem(LS.sortKey);
      // v185：换手列已换成市值，老的排序偏好作废（否则会按一个看不见的列排）
      if (sk && sk !== 'turnover') S.sortKey = sk;
      if (sk === 'turnover') { try { localStorage.removeItem(LS.sortKey); } catch (e) {} }
      const sa = localStorage.getItem(LS.sortAsc); if (sa !== null) S.sortAsc = sa === '1';
    } catch (e) {}
    try {
      // K线样式偏好：实心 solid / 空心 hollow
      const cs = localStorage.getItem(LS.candleStyle);
      S.candleStyle = (cs === 'hollow') ? 'hollow' : 'solid';
    } catch (e) {}

  bind();

  // 国际化：应用界面文本 + 初始化语言下拉
  applyI18n();
  const langSel = $('#langSel');
  if (langSel) {
    langSel.value = getLang();
    langSel.addEventListener('change', e => setLang(e.target.value));
  }

  // 点击「刷新失败，点此重试」手动重试行情
  const utEl = $('#updateTime');
  if (utEl) utEl.addEventListener('click', () => refresh());

  // 让控件与偏好同步
  $('#refreshSel').value = String(S.interval);
  if (S.sortKey) {
    $$('.sortable').forEach(x => {
      if (x.dataset.key === S.sortKey) { x.classList.add('sorted'); if (S.sortAsc) x.classList.add('asc'); }
    });
  }

  // 先探测后端（去重单次请求），本地模式跳过静态快照 JSON 下载，加快启动
  const hasBe = await detectBackend();
  const bootTasks = [loadWatchlist()];
  if (!hasBe) bootTasks.push(loadYtdSnapshot(), loadSectorsSnapshot());
  await Promise.all(bootTasks);
  showPublicNote();
  await refresh();
  restartTimer();
  // 低优先级延迟同步 7×24 角标（仅 1 次轻量请求，避免启动瞬间 6 并发打爆浏览器/CPU）
  if (hasBe) {
    setTimeout(() => {
      api('/api/wire24').then(d => {
        if (d && d.data) { S.wire24 = d; const el = $('#wire24Count'); if (el) el.textContent = d.data.length || '—'; }
      }).catch(() => {});
    }, 3500);
  }

  // URL hash 支持：#earnings 可直接打开美股财报页；#earnings&date=2026-08-17 可定位到指定日期
  const hashParts = (location.hash || '#').slice(1).split('&');
  const hashView = hashParts[0] || '';
  const hashParams = new URLSearchParams(hashParts.slice(1).join('&'));
  if (hashView === 'earnings') {
    const date = hashParams.get('date');
    if (date) S.earningsDate = date;
    const tab = $(`.tab[data-view="${hashView}"]`);
    if (tab) tab.click();
  } else if (hashView === 'kl') {
    const code = hashParams.get('code');
    if (code) { try { openKl(code); } catch (e) {} }
  } else if (['institutions', 'commodity', 'news', 'calendar', 'signals', 'earnres', 'xnews', 'wire24'].includes(hashView)) {
    const tab = document.querySelector(`.tab[data-view="${hashView}"]`);
    if (tab) tab.click();
  }
})();
