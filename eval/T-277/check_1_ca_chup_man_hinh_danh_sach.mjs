// T-277 tiêu chí 1. Ca chụp màn hình (dựng): danh sách theo hạng mục trang điểm, gu Hàn Quốc, 10tr, 200 khách.
// Mọi vendor có ảnh đứng trên mọi vendor không ảnh (3 vendor khớp gu không ảnh không chen lên đầu); vendor khớp gu có ảnh đứng đầu.
import { list, caCapu, expect, done } from "./lib/dung.mjs";
const r = list(caCapu());
const ids = r.map((v) => v.id);
expect(ids.length === 10, `danh sách ${ids.length} vendor, cần đủ 10 (không ẩn vendor không ảnh)`);
expect(ids[0] === "m_ngoisao", `vị trí 1 là ${ids[0]}, cần vendor khớp gu có ảnh (m_ngoisao)`);
const lastPhoto = Math.max(...ids.map((id, i) => (id === "m_ngoisao" || id.startsWith("g_") ? i : -1)));
const firstNoPhoto = Math.min(...ids.map((id, i) => (id.startsWith("m_") && id !== "m_ngoisao" ? i : 99)));
expect(lastPhoto < firstNoPhoto, `vendor không ảnh đứng ở vị trí ${firstNoPhoto + 1}, trên vendor có ảnh ở vị trí ${lastPhoto + 1}; thứ tự ${ids.join(",")}`);
expect(ids.slice(0, 3).every((id) => id === "m_ngoisao" || id.startsWith("g_")), `top 3 có vendor không ảnh: ${ids.slice(0, 3)}`);
done("ca chụp màn hình: top 3 toàn vendor có ảnh, vendor khớp gu có ảnh đứng đầu, vendor không ảnh vẫn còn trong danh sách");
