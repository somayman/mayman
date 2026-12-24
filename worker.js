import { DurableObject } from "cloudflare:workers";

const tra = (obj, status = 200) => new Response(typeof obj === "string" ? obj : JSON.stringify(obj), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const hopLe = d => Array.isArray(d) && d.length > 0 && d.length <= 20000 && d.every((r, i) =>
  Array.isArray(r) && r.length === 7 && r.every(Number.isInteger) && r[0] > (i ? d[i - 1][0] : 0) &&
  r.slice(1).every(x => x >= 1 && x <= 45) && new Set(r.slice(1)).size === 6);

const bam = async s => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const giong = async (a, b) => { const x = await bam(a), y = await bam(b); return x.every((v, i) => v === y[i]); };

export class Kho extends DurableObject {
  async doc() { return (await this.ctx.storage.get("data")) || null; }
  async ghi(pw, d, ip) {
    if (!this.env.MATKHAU) return [500, "Chưa đặt mật khẩu MATKHAU trên Cloudflare"];
    const k = "sai:" + ip, f = (await this.ctx.storage.get(k)) || { n: 0, t: 0 };
    if (Date.now() - f.t > 15 * 60000) f.n = 0;
    if (f.n >= 5) return [429, "Sai quá 5 lần. Đợi 15 phút rồi thử lại"];
    if (typeof pw !== "string" || !(await giong(pw, this.env.MATKHAU))) {
      await this.ctx.storage.put(k, { n: f.n + 1, t: Date.now() });
      return [401, "Sai mật khẩu"];
    }
    await this.ctx.storage.delete(k);
    if (!hopLe(d)) return [400, "Dữ liệu không hợp lệ"];
    const cu = await this.ctx.storage.get("data");
    if (cu) {
      if (d.length < JSON.parse(cu).length - 5) return [409, "Dữ liệu mới ít hơn bản trên web quá 5 kỳ nên không ghi đè"];
      await this.ctx.storage.put("data_truoc", cu);
    }
    await this.ctx.storage.put("data", JSON.stringify(d));
    return [200, "OK"];
  }
}

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== "/api/data") return env.ASSETS.fetch(req);
    const kho = env.KHO.get(env.KHO.idFromName("mega645"));
    if (req.method === "GET") {
      const d = await kho.doc();
      return d ? tra(d) : tra({ loi: "Chưa có dữ liệu" }, 404);
    }
    if (req.method === "POST") {
      let b; try { b = await req.json(); } catch (e) { return tra({ loi: "Yêu cầu không hợp lệ" }, 400); }
      const [s, m] = await kho.ghi(b && b.pw, b && b.d, req.headers.get("cf-connecting-ip") || "?");
      return tra({ loi: m }, s);
    }
    return tra({ loi: "Không hỗ trợ" }, 405);
  }
};
