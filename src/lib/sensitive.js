// YÊU CẦU (KPI): kiểm tra nội dung trước khi lưu, chặn chuỗi 12 số, số điện thoại, email, biển số xe KPI-MARK:11

/**
 * Quy tắc phát hiện. Không có cờ g để tránh lỗi lastIndex khi dùng lại.
 * Kết quả KHÔNG chứa đoạn khớp, để không đưa dữ liệu cá nhân vào thông báo hay log.
 */
export const SENSITIVE_RULES = [
  {
    type: 'digits12',
    label: 'chuỗi 12 chữ số liên tiếp',
    tests: [/\d{12}/]
  },
  {
    type: 'phone',
    label: 'số điện thoại',
    tests: [
      // 10 số, đầu 03/05/07/08/09, cho phép ngăn cách bằng khoảng trắng, dấu chấm, gạch nối (3-3-4 hoặc 4-3-3).
      /(?<!\d)0[35789]\d[\s.\-]?\d{3}[\s.\-]?\d{4}(?!\d)/,
      /(?<!\d)0[35789]\d{2}[\s.\-]?\d{3}[\s.\-]?\d{3}(?!\d)/,
      // Dạng quốc tế +84.
      /(?<!\d)\+84[\s.\-]?[35789](?:[\s.\-]?\d){8}(?!\d)/
    ]
  },
  {
    type: 'email',
    label: 'địa chỉ email',
    tests: [/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/]
  },
  {
    type: 'plate',
    label: 'mẫu biển số xe',
    tests: [
      // Ví dụ: 29A-123.45, 30F-12345, 29B1-12345, 29-B1 123.45, 59-X1 1234
      /(?<![A-Za-z0-9])\d{2}(?:[A-Z]{1,2}\d?-|-[A-Z]{1,2}\d?[-\s]?)(?:\d{3}\.\d{2}|\d{4,5})(?!\d)/i
    ]
  }
];

/**
 * Tìm các loại nội dung bị chặn trong một chuỗi.
 * @param {string} text
 * @returns {{type:string,label:string}[]}
 */
export function findSensitive(text) {
  const s = String(text === undefined || text === null ? '' : text);
  return SENSITIVE_RULES.filter((r) => r.tests.some((re) => re.test(s))).map((r) => ({
    type: r.type,
    label: r.label
  }));
}

/**
 * Kiểm tra một chuỗi.
 * @param {string} text
 * @returns {{ok:boolean, issues:{type:string,label:string}[], message:string}}
 */
export function checkSensitive(text) {
  const issues = findSensitive(text);
  const message = issues.length
    ? `Nội dung có ${issues.map((i) => i.label).join(', ')}. Vui lòng xóa hoặc thay bằng nội dung không định danh.`
    : '';
  return { ok: issues.length === 0, issues, message };
}

/**
 * Kiểm tra nhiều trường trước khi lưu (tiêu đề, ghi chú, tên danh mục...).
 * @param {{field:string,label:string,value:string}[]} fields
 * @returns {{ok:boolean, errors:{field:string,type:string,message:string}[]}}
 */
export function validateFields(fields) {
  const errors = [];
  for (const f of fields || []) {
    for (const issue of findSensitive(f.value)) {
      errors.push({
        field: f.field,
        type: issue.type,
        message: `Trường "${f.label}" có ${issue.label}. Vui lòng xóa hoặc thay bằng nội dung không định danh.`
      });
    }
  }
  return { ok: errors.length === 0, errors };
}
