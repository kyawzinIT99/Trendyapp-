// Lightweight 6-language UI locale store for Trendy Studio (Web, iOS, Android).
// Languages: English (en), Myanmar (my), Chinese (zh), Thai (th), Korean (ko), Japanese (ja).

export const STUDIO_LANG_KEY = 'trendy_studio_lang_v1';

export const STUDIO_LANGS = [
  { id: 'en', short: 'EN', native: 'English' },
  { id: 'my', short: 'MY', native: 'မြန်မာ' },
  { id: 'zh', short: 'ZH', native: '中文' },
  { id: 'th', short: 'TH', native: 'ไทย' },
  { id: 'ko', short: 'KO', native: '한국어' },
  { id: 'ja', short: 'JA', native: '日本語' },
];

const VALID_IDS = new Set(STUDIO_LANGS.map((l) => l.id));

export function readStudioLang(fallback = 'en') {
  if (typeof window === 'undefined') return fallback;
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param && VALID_IDS.has(param)) return param;
    const saved = window.localStorage.getItem(STUDIO_LANG_KEY);
    if (saved && VALID_IDS.has(saved)) return saved;
  } catch { /* ignore private mode */ }
  return VALID_IDS.has(fallback) ? fallback : 'en';
}

export function saveStudioLang(lang) {
  const next = VALID_IDS.has(lang) ? lang : 'en';
  if (typeof window === 'undefined') return next;
  try {
    window.localStorage.setItem(STUDIO_LANG_KEY, next);
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    window.dispatchEvent(new CustomEvent('trendy-lang-changed', { detail: next }));
    document.documentElement.lang = next;
  } catch { /* ignore */ }
  return next;
}

const DICT = {
  en: {
    tab_studio: 'Studio', tab_paint: 'Paint', tab_draw: 'Draw', tab_stories: 'Stories', tab_birthday: 'Birthday', tab_translate: 'Translate',
    hero_title: 'Coloring Studio', hero_sub: '{pics} pictures, 80 colours & {books} illustrated stories.',
    start_painting: 'Start Painting', free_pdf: 'Free 56-page PDF', buy_books: 'Buy Print Books',
    pdf_library: 'Printable PDF Library', custom_book_studio: 'Custom Book Studio',
    look_inside: 'Look Inside', save_pdf: 'Save PDF', saving: 'Saving…', saved: 'Saved!',
    storybooks: 'Storybooks', see_all: 'See all', show_fewer: 'Show fewer', create_book: 'Create your book',
    home: 'Home', share: 'Share', share_social: 'Share to Social', save: 'Save', save_png: 'Save PNG',
    draw_title: 'Drawing & Scratchboard', draw_sub: 'Scratch Rainbow Foil · Trace Any Photo · Free Draw',
    mode_scratch: '🌈 Scratch Foil', mode_trace: '📷 Trace Photo', mode_draw: '✏️ Free Draw',
    btn_scratch: 'Scratch', btn_draw: 'Draw', btn_erase: 'Erase', btn_undo: 'Undo', btn_clear: 'Clear',
    spin_3: '3-Color Spin', timelapse: 'Time-Lapse', my_badges: 'My Badges',
    // Birthday Studio
    bd_title: 'Birthday Studio', bd_sub: '30s video cards · {count} custom styles',
    bd_design: 'Design', bd_shuffle: 'Shuffle', bd_photo_add: 'Optional photo (stays on device)',
    bd_name: 'Name', bd_age: 'Age', bd_optional: 'optional', bd_language: 'Card Language', bd_greeting: 'Greeting',
    bd_clear: 'Clear', bd_name_ph: 'e.g. Mia', bd_wish_ph: 'Write a birthday wish…',
    bd_dl_png: 'Download PNG', bd_share_card: 'Share Card', bd_create_mp4: 'Create 30s MP4 Video',
    bd_dl_mp4: 'Download MP4', bd_rendering: 'Rendering…', bd_replay: 'Replay',
    bd_play_music: 'Play with music', bd_play_voice: 'Play with family voice', bd_play_silent: 'Play silently',
    bd_soundtrack: 'Birthday soundtrack', bd_silent_video: 'Silent video',
    bd_family_voice: 'Family voice', bd_voice_hint: 'Record a wish or choose a voice note up to 30 seconds.',
    bd_record: 'Record', bd_choose_audio: 'Choose audio', bd_voice_privacy: 'Voice stays on this device until you share.',
    // Book Studio
    bk_title: 'Coloring Book Studio', bk_mode_book: 'Book', bk_mode_paint: 'Paint Live',
    bk_step1: 'Step 1 · Book Setup', bk_step1_sub: 'Name, language & artwork collection',
    bk_child_name: 'Child’s Name', bk_collection: 'Book Collection',
    bk_step2: 'Step 2 · Print Production', bk_step2_sub: 'Paper size, resolution, bonus pages & clean seller print',
    bk_cover_style: 'Cover Style', bk_cover_color: 'Full-Color Cover', bk_cover_bw: 'Classic B&W Cover',
    bk_step3: 'Step 3 · Preview & Export', bk_sample_pdf: '2-Page Sample PDF (Cover + Page 1)',
    bk_share_page: 'Share Page', bk_share_pdf: 'Share PDF', bk_print_page: 'Print Page',
    bk_age: 'Age', bk_lang: 'Book Language', bk_paper: 'Paper', bk_tracing: 'Tracing',
    bk_pro_opts: 'Pro Print Studio Options', bk_grid_show: 'Preview All {count} Pages (Grid)',
    bk_grid_hide: 'Hide All Pages Grid', bk_page_png: 'This Page PNG',
    bk_privacy: 'Created right on your device. Names are never uploaded.',
  },
  my: {
    tab_studio: 'စတူဒီယို', tab_paint: 'ဆေးခြယ်', tab_draw: 'ခြစ်ဆွဲ', tab_stories: 'ပုံပြင်', tab_birthday: 'မွေးနေ့', tab_translate: 'ဘာသာပြန်',
    hero_title: 'ဆေးရောင်ခြယ်ခန်း', hero_sub: 'ပုံ {pics} · အရောင် ၈၀ ရောင် · ပုံပြင် {books} ပုဒ်',
    start_painting: 'ဆေးခြယ်မယ်', free_pdf: 'အခမဲ့ PDF · ၅၆ မျက်နှာ', buy_books: 'စာအုပ်ဝယ်မယ်',
    pdf_library: 'အခမဲ့ Printable PDF စာအုပ်များ', custom_book_studio: 'စိတ်ကြိုက်စာအုပ် ဖန်တီးမယ်',
    look_inside: 'ကြည့်မည်', save_pdf: 'သိမ်းမည်', saving: 'သိမ်းနေသည်…', saved: 'သိမ်းပြီး!',
    storybooks: 'ပုံပြင်စာအုပ်များ', see_all: 'အားလုံး', show_fewer: 'အနည်းငယ်သာ', create_book: 'စာအုပ်ဖန်တီးမယ်',
    home: 'ပင်မ', share: 'မျှဝေ', share_social: 'Social မျှဝေမယ်', save: 'သိမ်းမယ်', save_png: 'PNG သိမ်း',
    draw_title: 'ပုံဆွဲနှင့် ရောင်စုံခြစ်ခန်း', draw_sub: 'ခြစ်ဆွဲ · ပုံပေါ်ခြစ် · လွတ်လပ်စွာဆွဲ',
    mode_scratch: '🌈 ရောင်စုံခြစ်ဆွဲ', mode_trace: '📷 ပုံပေါ်ခြစ်ဆွဲ', mode_draw: '✏️ လွတ်လပ်စွာဆွဲ',
    btn_scratch: 'ခြစ်တံ', btn_draw: 'ခဲတံ', btn_erase: 'ဖျက်', btn_undo: 'နောက်ပြန်', btn_clear: 'ရှင်း',
    spin_3: '၃ ရောင် စိန်ခေါ်မှု', timelapse: 'Time-Lapse ဗီဒီယို', my_badges: 'ပြခန်းနှင့် ဆုတံဆိပ်',
    bd_title: 'မွေးနေ့ကတ် စတူဒီယို', bd_sub: 'မွေးနေ့ ဗီဒီယိုကတ် · ဒီဇိုင်း {count} မျိုး',
    bd_design: 'ဒီဇိုင်း', bd_shuffle: 'ကျပန်းရွေး', bd_photo_add: 'ဓာတ်ပုံ ထည့်ရန် (ဖုန်းထဲမှာသာ သိမ်း)',
    bd_name: 'နာမည်', bd_age: 'အသက်', bd_optional: 'ထည့်လိုက', bd_language: 'ကတ်ဘာသာ', bd_greeting: 'ဆုတောင်းစာ',
    bd_clear: 'ဖျက်မယ်', bd_name_ph: 'ဥပမာ – မောင်မောင်', bd_wish_ph: 'မွေးနေ့ဆုတောင်းစာ ရေးပါ…',
    bd_dl_png: 'PNG ဒေါင်းရန်', bd_share_card: 'ကတ် မျှဝေမယ်', bd_create_mp4: '30s ဗီဒီယို လုပ်ရန်',
    bd_dl_mp4: 'MP4 ဒေါင်းရန်', bd_rendering: 'ဗီဒီယို လုပ်နေသည်…', bd_replay: 'ပြန်ဖွင့်',
    bd_play_music: 'သီချင်းဖြင့် ဖွင့်မယ်', bd_play_voice: 'မိသားစုအသံဖြင့် ဖွင့်မယ်', bd_play_silent: 'အသံမပါ ဖွင့်မယ်',
    bd_soundtrack: 'မွေးနေ့သီချင်း', bd_silent_video: 'အသံမပါ ဗီဒီယို',
    bd_family_voice: 'မိသားစုအသံ', bd_voice_hint: '၃၀ စက္ကန့်အထိ အသံသွင်းနိုင်သည် (သို့) ဖိုင်ရွေးပါ။',
    bd_record: 'အသံသွင်း', bd_choose_audio: 'အသံဖိုင်ရွေး', bd_voice_privacy: 'အသံကို ဗီဒီယိုထဲမှာသာ ထည့်ပေးပါမယ်။',
    bk_title: 'ဆေးရောင်ခြယ် စာအုပ်စတူဒီယို', bk_mode_book: 'စာအုပ်', bk_mode_paint: 'ဆေးခြယ်',
    bk_step1: 'အဆင့် ၁ · စာအုပ် အချက်အလက်', bk_step1_sub: 'နာမည်၊ ဘာသာနှင့် စာအုပ်ပုံစံ ရွေးပါ',
    bk_child_name: 'ကလေးနာမည်', bk_collection: 'စာအုပ်ပုံစံ',
    bk_step2: 'အဆင့် ၂ · Print Production အပြင်အဆင်', bk_step2_sub: 'A4/A5၊ 300 DPI၊ Color Test နှင့် ဆိုင်သုံး clean layout',
    bk_cover_style: 'မျက်နှာဖုံး စတိုင်', bk_cover_color: 'ရောင်စုံ မျက်နှာဖုံး', bk_cover_bw: 'အဖြူအမဲ (B&W)',
    bk_step3: 'အဆင့် ၃ · Preview & Export', bk_sample_pdf: 'နမူနာ ၂ မျက်နှာ PDF',
    bk_share_page: 'မျှဝေ', bk_share_pdf: 'PDF မျှဝေမည်', bk_print_page: 'Print ထုတ်မည်',
    bk_age: 'အသက်', bk_lang: 'စာအုပ်ဘာသာ', bk_paper: 'စာရွက်', bk_tracing: 'စာရေးလေ့ကျင့်',
    bk_pro_opts: 'Pro Production (VIP)', bk_grid_show: 'စာမျက်နှာအားလုံး စစ်ကြည့်မည် ({count})',
    bk_grid_hide: 'စာမျက်နှာအားလုံး ပိတ်မည်', bk_page_png: 'ဒီစာမျက်နှာ PNG',
    bk_privacy: 'စာအုပ်တစ်ခုလုံးကို သင့်ဖုန်းထဲမှာပဲ ဖန်တီးပါတယ်။ ကလေးနာမည်ကို ဘယ်နေရာမှ မပို့ပါ။',
  },
  zh: {
    tab_studio: '工作室', tab_paint: '涂色', tab_draw: '画板', tab_stories: '故事', tab_birthday: '生日卡', tab_translate: '翻译',
    hero_title: '创意涂色工作室', hero_sub: '{pics} 幅插画、80 种颜色与 {books} 本绘本故事。',
    start_painting: '开始涂色', free_pdf: '免费 56 页 PDF', buy_books: '购买印刷书',
    pdf_library: '可打印 PDF 书库', custom_book_studio: '定制涂色书',
    look_inside: '预览内页', save_pdf: '保存 PDF', saving: '保存中…', saved: '已保存！',
    storybooks: '故事绘本', see_all: '查看全部', show_fewer: '收起', create_book: '创建绘本',
    home: '首页', share: '分享', share_social: '分享到社交', save: '保存', save_png: '保存 PNG',
    draw_title: '画板与刮画', draw_sub: '彩虹刮画 · 照片描摹 · 自由绘画',
    mode_scratch: '🌈 彩虹刮画', mode_trace: '📷 照片描摹', mode_draw: '✏️ 自由绘画',
    btn_scratch: '刮画', btn_draw: '绘画', btn_erase: '橡皮', btn_undo: '撤销', btn_clear: '清空',
    spin_3: '三色挑战', timelapse: '延时回放', my_badges: '作品与徽章',
    bd_title: '生日视频卡工作室', bd_sub: '30秒视频卡 · {count} 种风格组合',
    bd_design: '设计风格', bd_shuffle: '随机搭配', bd_photo_add: '添加照片（仅保存在本机）',
    bd_name: '姓名', bd_age: '年龄', bd_optional: '可选', bd_language: '卡片文字语言', bd_greeting: '祝福语',
    bd_clear: '清除', bd_name_ph: '例如：小明 / Mia', bd_wish_ph: '写下生日祝福…',
    bd_dl_png: '下载 PNG', bd_share_card: '分享贺卡', bd_create_mp4: '生成 30 秒 MP4 视频',
    bd_dl_mp4: '下载 MP4', bd_rendering: '正在生成…', bd_replay: '重播',
    bd_play_music: '带音乐播放', bd_play_voice: '带家人语音播放', bd_play_silent: '静音播放',
    bd_soundtrack: '生日背景音乐', bd_silent_video: '静音视频',
    bd_family_voice: '家人语音', bd_voice_hint: '录制祝福或上传最长 30 秒的音频。',
    bd_record: '录音', bd_choose_audio: '选择音频', bd_voice_privacy: '语音仅保留在您的设备上，直到您分享。',
    bk_title: '定制涂色书工作室', bk_mode_book: '书籍预览', bk_mode_paint: '在线涂色',
    bk_step1: '第 1 步 · 书籍信息', bk_step1_sub: '姓名、语言与插画系列',
    bk_child_name: '孩子姓名', bk_collection: '插画系列',
    bk_step2: '第 2 步 · 印刷设置', bk_step2_sub: '纸张尺寸、分辨率、附加页与无水印排版',
    bk_cover_style: '封面风格', bk_cover_color: '全彩书店封面', bk_cover_bw: '经典黑白封面',
    bk_step3: '第 3 步 · 预览与导出', bk_sample_pdf: '2 页免费试看 PDF',
    bk_share_page: '分享此页', bk_share_pdf: '分享 PDF', bk_print_page: '打印此页',
    bk_age: '年龄', bk_lang: '书籍文字语言', bk_paper: '纸张', bk_tracing: '描红',
    bk_pro_opts: '专业印刷选项 (VIP)', bk_grid_show: '网格预览全部 {count} 页',
    bk_grid_hide: '隐藏全部页面网格', bk_page_png: '当前页 PNG',
    bk_privacy: '在您的设备上本地生成，姓名不会上传。',
  },
  th: {
    tab_studio: 'สตูดิโอ', tab_paint: 'ระบายสี', tab_draw: 'วาดรูป', tab_stories: 'นิทาน', tab_birthday: 'วันเกิด', tab_translate: 'แปลภาษา',
    hero_title: 'สตูดิโอระบายสี', hero_sub: '{pics} ภาพวาด · 80 สี · นิทาน {books} เรื่อง',
    start_painting: 'เริ่มระบายสี', free_pdf: 'PDF ฟรี 56 หน้า', buy_books: 'สั่งซื้อสมุดพิมพ์',
    pdf_library: 'คลัง PDF พร้อมพิมพ์', custom_book_studio: 'สร้างสมุดระบายสี',
    look_inside: 'ดูข้างใน', save_pdf: 'บันทึก PDF', saving: 'กำลังบันทึก…', saved: 'บันทึกแล้ว!',
    storybooks: 'หนังสือนิทาน', see_all: 'ดูทั้งหมด', show_fewer: 'แสดงน้อยลง', create_book: 'สร้างหนังสือ',
    home: 'หน้าแรก', share: 'แชร์', share_social: 'แชร์ลงโซเชียล', save: 'บันทึก', save_png: 'บันทึก PNG',
    draw_title: 'กระดานวาดและขูดสี', draw_sub: 'ขูดสีรุ้ง · ลอกลายรูป · วาดอิสระ',
    mode_scratch: '🌈 ขูดสีรุ้ง', mode_trace: '📷 ลอกลายรูป', mode_draw: '✏️ วาดอิสระ',
    btn_scratch: 'ขูดสี', btn_draw: 'วาด', btn_erase: 'ยางลบ', btn_undo: 'ย้อนกลับ', btn_clear: 'ล้าง',
    spin_3: 'สุ่ม 3 สี', timelapse: 'ไทม์แลปส์', my_badges: 'แกลเลอรี & เหรียญ',
    bd_title: 'สตูดิโอการ์ดวันเกิด', bd_sub: 'วิดีโอการ์ด 30 วินาที · {count} สไตล์',
    bd_design: 'ดีไซน์', bd_shuffle: 'สุ่มสไตล์', bd_photo_add: 'เพิ่มรูปถ่าย (เก็บในเครื่องเท่านั้น)',
    bd_name: 'ชื่อ', bd_age: 'อายุ', bd_optional: 'ไม่บังคับ', bd_language: 'ภาษาบนการ์ด', bd_greeting: 'คำอวยพร',
    bd_clear: 'ล้างข้อความ', bd_name_ph: 'เช่น มีอา / Mia', bd_wish_ph: 'เขียนคำอวยพรวันเกิด…',
    bd_dl_png: 'ดาวน์โหลด PNG', bd_share_card: 'แชร์การ์ด', bd_create_mp4: 'สร้างวิดีโอ MP4 30 วิ',
    bd_dl_mp4: 'ดาวน์โหลด MP4', bd_rendering: 'กำลังสร้าง…', bd_replay: 'เล่นซ้ำ',
    bd_play_music: 'เล่นพร้อมเพลง', bd_play_voice: 'เล่นพร้อมเสียงครอบครัว', bd_play_silent: 'เล่นแบบปิดเสียง',
    bd_soundtrack: 'เพลงประกอบวันเกิด', bd_silent_video: 'วิดีโอไม่มีเสียง',
    bd_family_voice: 'เสียงครอบครัว', bd_voice_hint: 'อัดเสียงอวยพรหรือเลือกไฟล์เสียงสูงสุด 30 วินาที',
    bd_record: 'อัดเสียง', bd_choose_audio: 'เลือกไฟล์เสียง', bd_voice_privacy: 'เสียงจะเก็บไว้ในเครื่องของคุณจนกว่าคุณจะแชร์',
    bk_title: 'สตูดิโอสร้างสมุดระบายสี', bk_mode_book: 'สมุด', bk_mode_paint: 'ระบายสี',
    bk_step1: 'ขั้นตอน 1 · ข้อมูลสมุด', bk_step1_sub: 'ชื่อ ภาษา และชุดภาพวาด',
    bk_child_name: 'ชื่อเด็ก', bk_collection: 'ชุดภาพวาด',
    bk_step2: 'ขั้นตอน 2 · ตั้งค่าการพิมพ์', bk_step2_sub: 'ขนาดกระดาษ ความละเอียด หน้าเสริม และการพิมพ์สะอาด',
    bk_cover_style: 'สไตล์ปก', bk_cover_color: 'ปกสีเต็มหน้า', bk_cover_bw: 'ปกขาวดำ',
    bk_step3: 'ขั้นตอน 3 · ดูตัวอย่างและส่งออก', bk_sample_pdf: 'ตัวอย่าง PDF ฟรี 2 หน้า',
    bk_share_page: 'แชร์หน้านี้', bk_share_pdf: 'แชร์ PDF', bk_print_page: 'พิมพ์หน้านี้',
    bk_age: 'อายุ', bk_lang: 'ภาษาในสมุด', bk_paper: 'กระดาษ', bk_tracing: 'คัดลายมือ',
    bk_pro_opts: 'ตัวเลือกงานพิมพ์โปร (VIP)', bk_grid_show: 'ดูตัวอย่างครบทั้ง {count} หน้า',
    bk_grid_hide: 'ซ่อนตารางหน้าทั้งหมด', bk_page_png: 'หน้านี้ PNG',
    bk_privacy: 'สร้างบนอุปกรณ์ของคุณเท่านั้น ชื่อจะไม่ถูกอัปโหลด',
  },
  ko: {
    tab_studio: '스튜디오', tab_paint: '색칠', tab_draw: '그리기', tab_stories: '동화', tab_birthday: '생일카드', tab_translate: '번역',
    hero_title: '컬러링 스튜디오', hero_sub: '그림 {pics}장 · 80가지 색상 · 동화책 {books}권',
    start_painting: '색칠 시작', free_pdf: '무료 56쪽 PDF', buy_books: '인쇄북 구매',
    pdf_library: '인쇄용 PDF 도서관', custom_book_studio: '나만의 책 만들기',
    look_inside: '미리보기', save_pdf: 'PDF 저장', saving: '저장 중…', saved: '저장됨!',
    storybooks: '스토리북', see_all: '전체 보기', show_fewer: '간단히 보기', create_book: '책 만들기',
    home: '홈', share: '공유', share_social: 'SNS 공유', save: '저장', save_png: 'PNG 저장',
    draw_title: '드로잉 & 스크래치', draw_sub: '무지개 스크래치 · 사진 따라그리기 · 자유 그리기',
    mode_scratch: '🌈 스크래치', mode_trace: '📷 사진 트레이스', mode_draw: '✏️ 자유 그리기',
    btn_scratch: '긁기', btn_draw: '그리기', btn_erase: '지우기', btn_undo: '되돌리기', btn_clear: '지움',
    spin_3: '3색 챌린지', timelapse: '타임랩스', my_badges: '갤러리 & 배지',
    bd_title: '생일 카드 스튜디오', bd_sub: '30초 영상 카드 · {count}가지 스타일',
    bd_design: '디자인', bd_shuffle: '랜덤 조합', bd_photo_add: '사진 추가 (기기에만 저장)',
    bd_name: '이름', bd_age: '나이', bd_optional: '선택사항', bd_language: '카드 언어', bd_greeting: '축하 메시지',
    bd_clear: '지우기', bd_name_ph: '예: 민서 / Mia', bd_wish_ph: '생일 축하 메시지를 입력하세요…',
    bd_dl_png: 'PNG 다운로드', bd_share_card: '카드 공유', bd_create_mp4: '30초 MP4 영상 만들기',
    bd_dl_mp4: 'MP4 다운로드', bd_rendering: '제작 중…', bd_replay: '다시 재생',
    bd_play_music: '음악과 함께 재생', bd_play_voice: '가족 목소리로 재생', bd_play_silent: '무음 재생',
    bd_soundtrack: '생일 배경음악', bd_silent_video: '무음 영상',
    bd_family_voice: '가족 음성', bd_voice_hint: '최대 30초 음성 녹음 또는 파일 선택',
    bd_record: '녹음', bd_choose_audio: '오디오 선택', bd_voice_privacy: '음성은 공유하기 전까지 기기에만 저장됩니다.',
    bk_title: '나만의 컬러링북 스튜디오', bk_mode_book: '책 보기', bk_mode_paint: '색칠하기',
    bk_step1: '1단계 · 책 설정', bk_step1_sub: '이름, 언어 및 그림 컬렉션',
    bk_child_name: '아이 이름', bk_collection: '그림 컬렉션',
    bk_step2: '2단계 · 인쇄 설정', bk_step2_sub: '용지 크기, 해상도, 보너스 페이지',
    bk_cover_style: '표지 스타일', bk_cover_color: '풀컬러 표지', bk_cover_bw: '클래식 흑백 표지',
    bk_step3: '3단계 · 미리보기 & 내보내기', bk_sample_pdf: '2쪽 무료 샘플 PDF',
    bk_share_page: '페이지 공유', bk_share_pdf: 'PDF 공유', bk_print_page: '인쇄하기',
    bk_age: '나이', bk_lang: '책 언어', bk_paper: '용지', bk_tracing: '따라쓰기',
    bk_pro_opts: '프로 인쇄 옵션 (VIP)', bk_grid_show: '전체 {count}쪽 미리보기',
    bk_grid_hide: '전체 페이지 닫기', bk_page_png: '이 페이지 PNG',
    bk_privacy: '기기에서 직접 생성되며 이름은 업로드되지 않습니다.',
  },
  ja: {
    tab_studio: 'スタジオ', tab_paint: 'ぬりえ', tab_draw: 'おえかき', tab_stories: 'えほん', tab_birthday: '誕生日', tab_translate: '翻訳',
    hero_title: 'ぬりえスタジオ', hero_sub: 'イラスト {pics}枚・80色・えほん {books}冊',
    start_painting: 'ぬりえを始める', free_pdf: '無料 56ページ PDF', buy_books: '印刷ブック購入',
    pdf_library: '印刷用 PDF ライブラリ', custom_book_studio: 'オリジナル本作成',
    look_inside: 'なか見', save_pdf: 'PDF 保存', saving: '保存中…', saved: '保存完了！',
    storybooks: 'ストーリー絵本', see_all: 'すべて見る', show_fewer: '折りたたむ', create_book: '本をつくる',
    home: 'ホーム', share: 'シェア', share_social: 'SNSでシェア', save: '保存', save_png: 'PNG保存',
    draw_title: 'おえかき＆スクラッチ', draw_sub: 'レインボースクラッチ・写真トレース・自由描き',
    mode_scratch: '🌈 スクラッチ', mode_trace: '📷 写真トレース', mode_draw: '✏️ 自由描き',
    btn_scratch: 'けずる', btn_draw: '描く', btn_erase: '消しゴム', btn_undo: 'もどす', btn_clear: '消去',
    spin_3: '3色チャレンジ', timelapse: 'タイムラプス', my_badges: 'ギャラリー＆バッジ',
    bd_title: '誕生日カードスタジオ', bd_sub: '30秒動画カード・{count}通りのデザイン',
    bd_design: 'デザイン', bd_shuffle: 'シャッフル', bd_photo_add: '写真を追加（端末内のみ保存）',
    bd_name: 'お名前', bd_age: '年齢', bd_optional: '任意', bd_language: 'カードの言語', bd_greeting: 'メッセージ',
    bd_clear: 'クリア', bd_name_ph: '例：さくら / Mia', bd_wish_ph: 'お祝いメッセージを入力…',
    bd_dl_png: 'PNG ダウンロード', bd_share_card: 'カードをシェア', bd_create_mp4: '30秒 MP4 動画を作成',
    bd_dl_mp4: 'MP4 ダウンロード', bd_rendering: '作成中…', bd_replay: 'リプレイ',
    bd_play_music: '音楽付きで再生', bd_play_voice: '家族の声で再生', bd_play_silent: '無音で再生',
    bd_soundtrack: 'BGMサウンド', bd_silent_video: '無音動画',
    bd_family_voice: '家族のメッセージ音声', bd_voice_hint: '最大30秒の録音または音声ファイルを選択。',
    bd_record: '録音', bd_choose_audio: '音声を選択', bd_voice_privacy: '音声はシェアするまで端末内にのみ保存されます。',
    bk_title: 'ぬりえブック作成スタジオ', bk_mode_book: 'ブック', bk_mode_paint: 'ぬりえ',
    bk_step1: 'ステップ 1 · ブック設定', bk_step1_sub: '名前・言語・イラスト集',
    bk_child_name: 'お子さまのお名前', bk_collection: 'イラスト集',
    bk_step2: 'ステップ 2 · 印刷設定', bk_step2_sub: '用紙サイズ・解像度・おまけページ',
    bk_cover_style: '表紙スタイル', bk_cover_color: 'フルカラー表紙', bk_cover_bw: 'モノクロ表紙',
    bk_step3: 'ステップ 3 · プレビュー＆書き出し', bk_sample_pdf: '無料 2ページ サンプル PDF',
    bk_share_page: 'ページをシェア', bk_share_pdf: 'PDFをシェア', bk_print_page: '印刷する',
    bk_age: '年齢', bk_lang: '本の言語', bk_paper: '用紙', bk_tracing: 'なぞり書き',
    bk_pro_opts: 'プロ印刷オプション (VIP)', bk_grid_show: '全 {count} ページを一覧表示',
    bk_grid_hide: '一覧を閉じる', bk_page_png: 'このページ PNG',
    bk_privacy: '端末上で作成されます。お名前は送信されません。',
  },
};

export function tStudio(lang, key, vars = {}) {
  const table = DICT[lang] || DICT.en;
  let str = table[key] ?? DICT.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}
