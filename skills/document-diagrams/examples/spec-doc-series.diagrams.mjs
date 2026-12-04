// The nine diagrams of the spec-document series (BRD → SRS → SA → SD), kept as examples to copy.
import { swimlane, vmodel, context, domainModel, stateMachine, sequence, blockDiagram, side } from '../scripts/diagram-kit.mjs';

const asIs = swimlane({
  lanes: ['經銷商', '業務助理', 'ERP', '倉庫', '客服'],
  cols: 6,
  nodes: [
    { id: 'order', lane: 0, col: 1, label: '電話／傳真／\n通訊軟體下單' },
    { id: 'key', lane: 1, col: 2, label: '手動鍵入訂單', pain: '錯誤率約 5%' },
    { id: 'erp', lane: 2, col: 3, label: '建立訂單' },
    { id: 'ship', lane: 3, col: 4, label: '出貨' },
    { id: 'ask', lane: 0, col: 5, label: '來電詢問進度', pain: '每日約 42 通' },
    { id: 'cs', lane: 4, col: 6, label: '查詢 ERP\n後回覆' },
  ],
  edges: [
    { from: 'order', to: 'key', route: 'hv' },
    { from: 'key', to: 'erp', route: 'hv' },
    { from: 'erp', to: 'ship', route: 'hv' },
    { from: 'ask', to: 'cs', route: 'hv' },
  ],
});

const toBe = swimlane({
  lanes: ['經銷商', '下單系統', '業務', 'ERP', '倉庫'],
  cols: 7,
  nodes: [
    { id: 'order', lane: 0, col: 1, label: '線上下單' },
    { id: 'check', lane: 1, col: 2, label: '檢查信用額度' },
    { id: 'approve', lane: 2, col: 3, label: '審核超額訂單' },
    { id: 'erp', lane: 3, col: 4, label: '建立訂單' },
    { id: 'ship', lane: 4, col: 5, label: '出貨\n產生物流單號' },
    { id: 'update', lane: 1, col: 6, label: '更新訂單狀態' },
    { id: 'track', lane: 0, col: 7, label: '自行查詢進度' },
  ],
  edges: [
    { from: 'order', to: 'check', route: 'hv' },
    { from: 'check', to: 'erp', route: 'hv', label: '額度內' },
    { from: 'check', to: 'approve', route: 'vh', label: '超過額度' },
    { from: 'approve', to: 'erp', route: 'vh', label: '核准' },
    { from: 'erp', to: 'ship', route: 'hv' },
    { from: 'ship', to: 'update', route: 'hv', label: '回寫出貨資訊' },
    { from: 'update', to: 'track', route: 'hv' },
  ],
});


const srsContext = context({
  title: '經銷商\n線上下單系統',
  left: [
    { name: '經銷商', label: '下單、查詢進度', both: true },
    { name: '業務', label: '審核超額訂單', both: true },
    { name: '系統管理員', label: '帳號與權限管理' },
  ],
  right: [
    { name: 'ERP', kind: 'system', label: '送出訂單\n取回價格、庫存、出貨資訊', both: true },
    { name: 'Email 服務', kind: 'system', label: '審核與出貨通知' },
  ],
});

// ---------- SA diagrams ----------
const saDomain = domainModel({
  W: 1140, H: 760, legend: true,
  entities: [
    { id: 'sales', x: 30, y: 40, name: '業務', attrs: ['員工編號', '姓名', 'Email'] },
    { id: 'dealer', x: 330, y: 40, name: '經銷商', attrs: ['經銷商編號', '名稱', '狀態（啟用／停用）', '預設收件資訊', '信用額度 ※', '未結帳款 ※'] },
    { id: 'price', x: 630, y: 40, name: '合約價', src: 'erp', attrs: ['單價', '生效日'] },
    { id: 'product', x: 910, y: 40, name: '商品', src: 'erp', attrs: ['料號', '名稱', '包裝單位', '是否停售'] },
    { id: 'user', x: 30, y: 300, name: '使用者', attrs: ['帳號', '姓名', '角色', '狀態'] },
    { id: 'order', x: 330, y: 300, name: '訂單', attrs: ['訂單編號', '狀態', '訂單總額', '收件人姓名', '收件人電話', '收件地址', '希望到貨日', '備註', '送出時間'] },
    { id: 'item', x: 630, y: 330, name: '訂單明細', attrs: ['數量', '單價（送出時）', '小計'] },
    { id: 'review', x: 30, y: 560, name: '審核紀錄', attrs: ['結果（核准／退回）', '退回原因', '審核人（業務）', '審核時間'] },
    { id: 'ship', x: 630, y: 560, name: '出貨資訊', src: 'erp', attrs: ['出貨日', '物流單號'] },
  ],
  links: [
    { pts: B => [side(B.sales, 'r'), [B.dealer.l, B.sales.cy]], m1: '1', m2: 'N', label: '負責' },
    { pts: B => [side(B.dealer, 'l', 50), [B.user.cx, B.dealer.cy + 50], side(B.user, 't')], m1: '1', m2: 'N', label: '所屬', labelSeg: 1 },
    { pts: B => [side(B.dealer, 'b'), side(B.order, 't')], m1: '1', m2: 'N', label: '擁有' },
    { pts: B => [side(B.user, 'r', -20), [B.order.l, B.user.cy - 20]], m1: '1', m2: 'N', label: '建立' },
    { pts: B => [[B.order.r, B.item.cy], side(B.item, 'l')], m1: '1', m2: '1..50', label: '包含', labelDy: 22 },
    { pts: B => [side(B.item, 'r'), [B.product.cx, B.item.cy], side(B.product, 'b')], m1: 'N', m2: '1', label: '品項', labelSeg: 1 },
    { pts: B => [side(B.dealer, 'r', -30), side(B.price, 'l', -30 + (B.dealer.cy - B.price.cy))], m1: '1', m2: 'N' },
    { pts: B => [side(B.product, 'l'), [B.price.r, B.product.cy]], m1: '1', m2: 'N' },
    { pts: B => [[B.order.l, B.order.b - 30], [B.review.cx, B.order.b - 30], side(B.review, 't')], m1: '1', m2: '0..1', label: '審核', labelSeg: 0 },
    { pts: B => [[B.order.r, B.order.b - 30], [B.ship.cx, B.order.b - 30], side(B.ship, 't')], m1: '1', m2: '0..1', label: '出貨', labelSeg: 0 },
  ],
});

const saState = stateMachine({
  W: 960, H: 540,
  group: { x: 150, y: 24, w: 540, h: 330, label: '可由經銷商取消的狀態' },
  nodes: [
    { id: 's', start: true, x: 60, y: 200 },
    { id: 'pending', x: 200, y: 64, label: '待審核' },
    { id: 'sent', x: 200, y: 254, label: '已送出' },
    { id: 'confirmed', x: 490, y: 254, label: '已確認' },
    { id: 'rejected', x: 760, y: 64, label: '已退回', terminal: true },
    { id: 'shipped', x: 760, y: 254, label: '已出貨', terminal: true },
    { id: 'cancelled', x: 420, y: 450, label: '已取消', terminal: true },
    { id: 'erpRej', x: 155, y: 450, label: 'ERP 退件？', dashed: true },
  ],
  edges: [
    { pts: P => [[P.s.cx, P.s.t], [P.s.cx, P.pending.cy - 12], [P.pending.l, P.pending.cy - 12]], label: '送出［超額］', labelSeg: 1, dy: -2 },
    { pts: P => [[P.s.cx, P.s.b], [P.s.cx, P.sent.cy], [P.sent.l, P.sent.cy]], label: '送出［額度內］', labelSeg: 1, dy: -16 },
    { pts: P => [side(P.pending, 'b'), side(P.sent, 't')], label: '業務核准' },
    { pts: P => [side(P.pending, 'r'), side(P.rejected, 'l')], label: '業務退回' },
    { pts: P => [side(P.sent, 'r'), side(P.confirmed, 'l')], label: 'ERP 建單成功' },
    { pts: P => [side(P.confirmed, 'r'), side(P.shipped, 'l')], label: 'ERP 回寫出貨' },
    { pts: P => [[P.cancelled.cx, 354], [P.cancelled.cx, P.cancelled.t]], label: '經銷商取消' },
    { pts: P => [[P.sent.l + 40, P.sent.b], [P.sent.l + 40, P.erpRej.t]], dashed: true, label: '待決 OI-03', dy: 18 },
  ],
});

const saSeq = sequence({
  W: 1000,
  parts: [
    { id: 'dealer', name: '經銷商', x: 110 },
    { id: 'sys', name: '下單系統', x: 400 },
    { id: 'erp', name: 'ERP', x: 680, kind: 'system' },
    { id: 'mail', name: 'Email 服務', x: 890, kind: 'system' },
  ],
  steps: [
    { from: 'dealer', to: 'sys', text: '1. 送出訂單' },
    { from: 'sys', to: 'erp', text: '2. 取得合約價、未結帳款' },
    { from: 'erp', to: 'sys', text: '3. 回傳', reply: true },
    { from: 'sys', to: 'sys', text: '4. 計算可用額度（SR-02）' },
    { alt: '［額度內］' },
    { from: 'sys', to: 'sys', text: '5. 訂單狀態 → 已送出' },
    { from: 'sys', to: 'dealer', text: '6. MSG-ORD-001', reply: true },
    { from: 'sys', to: 'erp', text: '7. 寫入訂單' },
    { from: 'erp', to: 'sys', text: '8. 建單成功', reply: true },
    { from: 'sys', to: 'sys', text: '9. 訂單狀態 → 已確認' },
    { else: '［超額］' },
    { from: 'sys', to: 'sys', text: '5. 訂單狀態 → 待審核' },
    { from: 'sys', to: 'mail', text: '6. 寄送待審核通知給負責業務' },
    { from: 'sys', to: 'dealer', text: '7. MSG-APR-001', reply: true },
    { end: true },
    { alt: '［步驟 7 寫入訂單時 ERP 無法連線］' },
    { from: 'sys', to: 'sys', text: '保留訂單，排入重送佇列' },
    { from: 'sys', to: 'erp', text: '每 5 分鐘重送，直到成功' },
    { else: '［連續失敗 30 分鐘］' },
    { from: 'sys', to: 'mail', text: '通知系統管理員（IF-ERP-003）' },
    { end: true },
  ],
});

// ---------- SD diagrams ----------
const sdComponents = (() => {
  const gx = 300, gw = 440, cw = 125, c = [gx + 17, gx + 157, gx + 297];
  const wc = [gx + 17, gx + 227], ww = 196;
  return blockDiagram({
    W: 1170, H: 670,
    groups: [
      { x: gx, y: 40, w: gw, h: 290, label: 'API 服務' },
      { x: gx, y: 380, w: gw, h: 230, label: '背景工作（Worker）' },
    ],
    nodes: [
      { x: 30, y: 150, w: 150, h: 80, label: 'Web 前端\n（瀏覽器）' },
      { x: gx + 17, y: 75, w: 406, h: 44, label: '授權：驗證身分、套用資料範圍', size: 13 },
      { x: c[0], y: 140, w: cw, h: 54, label: '下單 ORD' },
      { x: c[1], y: 140, w: cw, h: 54, label: '審核 APR' },
      { x: c[2], y: 140, w: cw, h: 54, label: '查詢 TRK' },
      { x: c[0], y: 220, w: cw, h: 54, label: '帳號 ACC' },
      { x: c[1], y: 220, w: cw, h: 54, label: '訂單狀態服務', size: 13 },
      { x: c[2], y: 220, w: cw, h: 54, label: 'ERP 整合', size: 13 },
      { x: wc[0], y: 420, w: ww, h: 54, label: 'ERP 送出（outbox）', size: 13 },
      { x: wc[1], y: 420, w: ww, h: 54, label: '出貨資訊同步', size: 13 },
      { x: wc[0], y: 500, w: ww, h: 54, label: '商品資料同步', size: 13 },
      { x: wc[1], y: 500, w: ww, h: 54, label: '通知寄送、排程工作', size: 13 },
      { x: 810, y: 245, w: 130, h: 120, label: 'PostgreSQL', kind: 'db' },
      { x: 960, y: 70, w: 180, h: 80, label: 'ERP', kind: 'ext' },
      { x: 960, y: 530, w: 180, h: 64, label: 'Email 服務', kind: 'ext' },
    ],
    edges: [
      { pts: [[180, 190], [gx, 190]], label: 'HTTPS' },
      { pts: [[c[2] + cw, 247], [780, 247], [780, 110], [960, 110]], label: '查合約價、帳款', labelSeg: 2 },
      { pts: [[gx + gw, 300], [810, 300]], label: '讀寫' },
      { pts: [[gx + gw, 450], [875, 450], [875, 368]], label: 'outbox\n同步資料', labelSeg: 1 },
      { pts: [[gx + gw, 500], [1050, 500], [1050, 150]], label: '送出訂單、取回出貨與商品資料', labelSeg: 0 },
      { pts: [[gx + gw, 562], [960, 562]], label: '寄送通知' },
    ],
    legend: true,
  });
})();

const sdRuntime = sequence({
  W: 1090,
  parts: [
    { id: 'web', name: 'Web 前端', x: 100 },
    { id: 'api', name: 'API 服務', x: 300 },
    { id: 'db', name: 'PostgreSQL', x: 500 },
    { id: 'wk', name: 'ERP 送出 Worker', x: 700 },
    { id: 'erp', name: 'ERP', x: 980, kind: 'system' },
  ],
  steps: [
    { from: 'web', to: 'api', text: '1. POST /api/orders' },
    { from: 'api', to: 'api', text: '2. 檢查欄位、資料範圍' },
    { from: 'api', to: 'erp', text: '3. 查合約價、未結帳款' },
    { from: 'erp', to: 'api', text: '4. 回傳', reply: true },
    { alt: '［價格與確認頁相同］' },
    { pad: 18 },
    { from: 'api', to: 'db', text: '5. 同一交易寫入訂單、明細、outbox' },
    { from: 'api', to: 'web', text: '6. 201 訂單編號', reply: true },
    { else: '［價格已變動］' },
    { pad: 18 },
    { from: 'api', to: 'web', text: '5. 409 PRICE_CHANGED', reply: true },
    { end: true },
    { pad: 14 },
    { from: 'wk', to: 'db', text: '7. 每 30 秒取出待送 outbox' },
    { from: 'wk', to: 'erp', text: '8. 建立訂單（外部單號＝訂單編號）' },
    { alt: '［成功］' },
    { pad: 18 },
    { from: 'erp', to: 'wk', text: '9. ERP 單號', reply: true },
    { from: 'wk', to: 'db', text: '10. 狀態 → 已確認' },
    { else: '［逾時或錯誤］' },
    { pad: 18 },
    { from: 'wk', to: 'db', text: '9. 記錄失敗，5 分鐘後重試' },
    { from: 'wk', to: 'wk', text: '10. 滿 30 分鐘則告警' },
    { end: true },
  ],
});

export default [
  { name: 'brd-as-is', svg: asIs },
  { name: 'brd-to-be', svg: toBe },
  { name: 'v-model', svg: vmodel() },
  { name: 'srs-context', svg: srsContext },
  { name: 'sa-domain', svg: saDomain },
  { name: 'sa-state', svg: saState },
  { name: 'sa-sequence', svg: saSeq },
  { name: 'sd-components', svg: sdComponents },
  { name: 'sd-runtime', svg: sdRuntime },
];
