/**
 * The visitor's own address. The site sits behind Cloudflare, which passes it in this header (and refuses a request that arrives with one already set).
 * req.ip there is one of Cloudflare's addresses: it changes between one person's requests and is shared between people. Without the header (local
 * development) req.ip is the visitor.
 */
export const clientIp = (req) => req.get?.('cf-connecting-ip') || req.ip
