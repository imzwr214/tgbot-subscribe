import { parse, stringify } from "yaml";

type MihomoConfig = Record<string, unknown>;
type MihomoGroup = Record<string, unknown>;

const NOTICE_FILTER = "(?i)(剩余|流量|到期|过期|套餐|官网|重置|traffic|expire|reset)";
const EMBY_NO_CN_JP_FILTER = "(?i)(剩余|流量|到期|过期|套餐|官网|重置|traffic|expire|reset|中国大陆|中國大陸|大陆|大陸|内地|內地|北京|上海|广州|廣州|深圳|\\bCN\\b|Mainland|China(?!\\s*(Hong\\s*Kong|Taiwan|Macau|Macao))|🇯🇵|日本|东京|大阪|\\bJP\\b|Japan|Tokyo|Osaka)";
const RULESET_PATH = "./ruleset/custom";
const NOTICE_NAME_PATTERN = /(剩余|流量|到期|过期|套餐|官网|重置|traffic|expire|reset)/i;
const EMBY_NO_CN_JP_PATTERN = /(剩余|流量|到期|过期|套餐|官网|重置|traffic|expire|reset|中国大陆|中國大陸|大陆|大陸|内地|內地|北京|上海|广州|廣州|深圳|\bCN\b|Mainland|China(?!\s*(Hong\s*Kong|Taiwan|Macau|Macao))|🇯🇵|日本|东京|大阪|\bJP\b|Japan|Tokyo|Osaka)/i;

const CUSTOM_RULE_PROVIDERS: Record<string, MihomoConfig> = {
  SpeedtestInternational: {
    ...yamlRuleProvider("https://kelee.one/Tool/Clash/Rule/SpeedtestInternational.yaml", "SpeedtestInternational.yaml"),
    header: { "User-Agent": ["clash.meta"] }
  },
  AdBlock_Custom: yamlRuleProvider("https://yfamilys.com/rule/AntiAD.rule", "AntiAD.yaml"),
  PikPak: yamlRuleProvider("https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/PikPak/PikPak.yaml", "PikPak.yaml"),
  YouTube_Custom: yamlRuleProvider("https://yfamilys.com/rule/YouTube.rule", "YouTube.yaml"),
  Telegram_Custom: yamlRuleProvider("https://yfamilys.com/rule/Telegram.rule", "Telegram.yaml"),
  Netflix_Custom: yamlRuleProvider("https://yfamilys.com/rule/Netflix.rule", "Netflix.yaml"),
  Spotify_Custom: yamlRuleProvider("https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Spotify/Spotify.yaml", "Spotify.yaml"),
  AppleMusic_Custom: yamlRuleProvider("https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/AppleMusic/AppleMusic.yaml", "AppleMusic.yaml"),
  Emby_Proxy: yamlRuleProvider("https://myemby-rules-proxy.beiying66666.workers.dev/r/clash-proxy", "Emby_Proxy.yaml"),
  Emby_Direct: yamlRuleProvider("https://myemby-rules-proxy.beiying66666.workers.dev/r/clash-direct", "Emby_Direct.yaml"),
  Emby_No_CN_JP: yamlRuleProvider("https://myemby-rules-proxy.beiying66666.workers.dev/r/clash-no-cn-jp", "Emby_No_CN_JP.yaml"),
  AI_Kelee: yamlRuleProvider("https://raw.githubusercontent.com/imzwr214/kelee-AI-rule/main/rules/Clash/AI.yaml", "AI_Kelee.yaml"),
  AI_JohnsonRan: {
    type: "http",
    behavior: "domain",
    format: "mrs",
    interval: 86400,
    url: "https://raw.githubusercontent.com/JohnsonRan/CRules/mihomo/resources/rules/ai.mrs",
    path: `${RULESET_PATH}/AI_JohnsonRan.mrs`
  },
  AI_Repcz: textRuleProvider("https://raw.githubusercontent.com/Repcz/Tool/X/mihomo/Rules/AI.list", "AI_Repcz.list"),
  TikTok_Custom: yamlRuleProvider("https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/TikTok/TikTok.yaml", "TikTok.yaml")
};

const CUSTOM_RULES = [
  "PROCESS-NAME,rayemby-local-bench-node.exe,DIRECT",
  "RULE-SET,AdBlock_Custom,REJECT",
  "RULE-SET,Emby_Direct,🎬 直连 Emby",
  "RULE-SET,Emby_No_CN_JP,🎬 代理 Emby (禁日直)",
  "RULE-SET,Emby_Proxy,🎬 普通代理 Emby",
  "RULE-SET,YouTube_Custom,📺 YouTube",
  "RULE-SET,Netflix_Custom,🍿 Netflix",
  "RULE-SET,Spotify_Custom,🎧 Spotify",
  "RULE-SET,AppleMusic_Custom,🎵 Apple Music",
  "RULE-SET,Telegram_Custom,✈️ Telegram",
  "RULE-SET,AI_Kelee,🤖 AI 专属",
  "RULE-SET,AI_JohnsonRan,🤖 AI 专属",
  "RULE-SET,AI_Repcz,🤖 AI 专属",
  "RULE-SET,PikPak,☁️ PikPak",
  "RULE-SET,TikTok_Custom,🎵 TikTok 专属",
  "GEOSITE,cn,DIRECT",
  "GEOIP,LAN,DIRECT,no-resolve",
  "GEOIP,CN,DIRECT,no-resolve",
  "RULE-SET,SpeedtestInternational,✋ 手动选择 (MANUAL)",
  "MATCH,✋ 手动选择 (MANUAL)"
];

export class MihomoExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MihomoExportError";
  }
}

export interface ClashNodeSubscriptionResult {
  yaml: string;
  exportedCount: number;
  skippedCount: number;
  skippedProtocols: string[];
}

export function generateMihomoSubscription(raw: string): string {
  let parsed: unknown;
  try {
    parsed = parse(raw);
  } catch {
    throw new MihomoExportError("订阅不是有效的 Clash/Mihomo YAML");
  }

  if (!isRecord(parsed)) {
    throw new MihomoExportError("订阅不是标准 Clash/Mihomo YAML 配置");
  }

  const config: MihomoConfig = { ...parsed };
  const proxyNames = recordArray(config.proxies)
    .map((proxy) => typeof proxy.name === "string" ? proxy.name.trim() : "")
    .filter(Boolean);
  const proxyProviders = isRecord(config["proxy-providers"]) ? config["proxy-providers"] : {};
  if (proxyNames.length === 0 && Object.keys(proxyProviders).length === 0) {
    throw new MihomoExportError("当前订阅没有可用的 Mihomo proxies 或 proxy-providers");
  }

  config["rule-providers"] = CUSTOM_RULE_PROVIDERS;
  config["proxy-groups"] = buildProxyGroups(
    Object.keys(proxyProviders).length === 0 ? proxyNames.filter((name) => !NOTICE_NAME_PATTERN.test(name)) : undefined
  );
  config.rules = CUSTOM_RULES;

  return `${stringify(config, { indent: 2, lineWidth: 0 }).trimEnd()}\n`;
}

export function generateClashNodeSubscription(nodeUris: string[]): ClashNodeSubscriptionResult {
  const normalizedUris = nodeUris.map((uri) => uri.trim()).filter(Boolean);
  const converted = normalizedUris.map((uri, index) => ({
    uri,
    proxy: toMihomoVlessProxy(uri, index)
  }));
  const inlineProxies = converted.map((item) => item.proxy).filter((proxy): proxy is MihomoConfig => proxy !== null);
  ensureUniqueProxyNames(inlineProxies);
  if (inlineProxies.length === 0) throw new MihomoExportError("节点合集没有可导出的 VLESS 节点");
  const skipped = converted.filter((item) => item.proxy === null);
  return {
    yaml: `${stringify({ proxies: inlineProxies }, { indent: 2, lineWidth: 0 }).trimEnd()}\n`,
    exportedCount: inlineProxies.length,
    skippedCount: skipped.length,
    skippedProtocols: uniqueStrings(skipped.map((item) => nodeProtocolName(item.uri)))
  };
}

function nodeProtocolName(uri: string): string {
  return uri.match(/^([a-z][a-z0-9+.-]*):\/\//i)?.[1]?.toUpperCase() ?? "未知";
}

function toMihomoVlessProxy(uri: string, index: number): MihomoConfig | null {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return null;
  }
  if (url.protocol !== "vless:") return null;

  const uuid = decodeUriPart(url.username);
  const server = url.hostname;
  const port = Number(url.port);
  if (!uuid || !server || !Number.isInteger(port) || port < 1 || port > 65535) return null;

  const query = url.searchParams;
  const security = query.get("security")?.toLowerCase() ?? "none";
  const network = query.get("type")?.toLowerCase() || "tcp";
  const sni = query.get("sni") || query.get("servername") || "";
  const host = query.get("host") || sni;
  const proxy: MihomoConfig = {
    name: decodeUriPart(url.hash.slice(1)).trim() || `VLESS ${index + 1}`,
    type: "vless",
    server,
    port,
    uuid,
    network,
    udp: true
  };

  const flow = query.get("flow");
  if (flow) proxy.flow = flow;
  const fingerprint = query.get("fp");
  if (fingerprint) proxy["client-fingerprint"] = fingerprint;
  if (security === "tls" || security === "reality") {
    proxy.tls = true;
    if (sni) proxy.servername = sni;
    const alpn = query.get("alpn")?.split(",").map((item) => item.trim()).filter(Boolean);
    if (alpn?.length) proxy.alpn = alpn;
    if (["1", "true"].includes(query.get("allowInsecure")?.toLowerCase() ?? "")) proxy["skip-cert-verify"] = true;
  }
  if (security === "reality") {
    const publicKey = query.get("pbk");
    const shortId = query.get("sid");
    if (!publicKey) return null;
    proxy["reality-opts"] = {
      "public-key": publicKey,
      ...(shortId ? { "short-id": shortId } : {})
    };
  }

  if (network === "ws") {
    proxy["ws-opts"] = {
      path: query.get("path") || "/",
      ...(host ? { headers: { Host: host } } : {})
    };
  } else if (network === "grpc") {
    const serviceName = query.get("serviceName") || query.get("service-name");
    if (serviceName) proxy["grpc-opts"] = { "grpc-service-name": serviceName };
  } else if (network === "httpupgrade") {
    proxy["http-upgrade-opts"] = {
      path: query.get("path") || "/",
      ...(host ? { headers: { Host: host } } : {})
    };
  } else if (network === "xhttp") {
    proxy["xhttp-opts"] = {
      path: query.get("path") || "/",
      ...(query.get("mode") ? { mode: query.get("mode") } : {})
    };
  }
  return proxy;
}

function decodeUriPart(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function ensureUniqueProxyNames(proxies: MihomoConfig[]): void {
  const counts = new Map<string, number>();
  for (const proxy of proxies) {
    const baseName = typeof proxy.name === "string" ? proxy.name : "VLESS";
    const count = (counts.get(baseName) ?? 0) + 1;
    counts.set(baseName, count);
    if (count > 1) proxy.name = `${baseName} ${count}`;
  }
}

function buildProxyGroups(proxyNames?: string[]): MihomoGroup[] {
  return [
    selectableGroup("✋ 手动选择 (MANUAL)", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Global.png", proxyNames),
    selectableGroup("🤖 AI 专属", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/AI.png", proxyNames),
    selectableGroup("📺 YouTube", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/YouTube.png", proxyNames),
    selectableGroup("🍿 Netflix", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Netflix.png", proxyNames),
    selectableGroup("🎧 Spotify", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Spotify.png", proxyNames),
    selectableGroup("🎵 Apple Music", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Apple_Music.png", proxyNames),
    selectableGroup("✈️ Telegram", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Telegram.png", proxyNames),
    selectableGroup("🎵 TikTok 专属", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/TikTok_1.png", proxyNames),
    selectableGroup("☁️ PikPak", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Cloud.png", proxyNames),
    selectableGroup("🎬 普通代理 Emby", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Emby.png", proxyNames),
    {
      ...selectableGroup("🎬 代理 Emby (禁日直)", "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Emby.png", proxyNames?.filter((name) => !EMBY_NO_CN_JP_PATTERN.test(name))),
      ...(proxyNames ? {} : { "exclude-filter": EMBY_NO_CN_JP_FILTER, "exclude-type": "direct" }),
      "empty-fallback": "REJECT"
    },
    {
      name: "🎬 直连 Emby",
      type: "select",
      icon: "https://github.com/Koolson/Qure/raw/master/IconSet/Color/Emby.png",
      proxies: ["DIRECT"]
    }
  ];
}

function selectableGroup(name: string, icon: string, proxyNames?: string[]): MihomoGroup {
  return {
    name,
    type: "select",
    icon,
    ...(proxyNames ? { proxies: proxyNames } : { "include-all": true, "exclude-filter": NOTICE_FILTER })
  };
}

function yamlRuleProvider(url: string, filename: string): MihomoConfig {
  return {
    type: "http",
    behavior: "classical",
    interval: 86400,
    url,
    path: `${RULESET_PATH}/${filename}`
  };
}

function textRuleProvider(url: string, filename: string): MihomoConfig {
  return {
    type: "http",
    behavior: "classical",
    format: "text",
    interval: 86400,
    url,
    path: `${RULESET_PATH}/${filename}`
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values)];
}
