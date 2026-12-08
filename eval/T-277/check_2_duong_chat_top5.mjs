// T-277 tiêu chí 2. Cùng ca ở đường chat (chatMatch, top 5): không vendor không ảnh nào lọt top 5 khi còn đủ vendor có ảnh;
// khi vendor có ảnh không đủ 5 thì vendor không ảnh vẫn vào để lấp chỗ (không bị loại).
import { CM, MP, caCapu, mk, GPHOTO, expect, done } from "./lib/dung.mjs";
const hasPhoto = (id) => id === "m_ngoisao" || id.startsWith("g_");
const a = CM.chatMatch(MP, { pool: caCapu() });
const idsA = a.matches.map((m) => m.vendor_id);
expect(idsA.length === 5 && idsA.every((id) => hasPhoto(id) || id.startsWith("m_")), `chatMatch không dùng pool truyền vào (opts.pool); kết quả ${idsA}`);
expect(idsA.every(hasPhoto), `top 5 chat có vendor không ảnh: ${idsA}`);
const pool2 = [mk("p1", { photos: [GPHOTO()] }), mk("n1", { styles: ["korean"] }), mk("n2", { styles: ["korean"] }), mk("n3", { styles: ["korean"] }), mk("n4", { styles: ["soft"] })];
const idsB = CM.chatMatch(MP, { pool: pool2 }).matches.map((m) => m.vendor_id);
expect(idsB.length === 5 && idsB[0] === "p1", `pool chỉ 1 vendor có ảnh: cần đủ 5 và p1 đứng đầu, nhận ${idsB}`);
done("chat top 5 toàn vendor có ảnh khi đủ ảnh; thiếu ảnh thì vendor không ảnh vẫn lấp chỗ");
