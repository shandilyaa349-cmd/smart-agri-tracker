/**
 * Lightweight multilingual UI dictionary for Farmer-to-World mobile app.
 * Languages: English (en), Hindi (hi), Marathi (mr), Arabic (ar).
 *
 * Honest scope note: Core navigation tabs, primary CTAs, headers, and key labels
 * are translated below. Detailed dynamic server content and some secondary helper
 * copy may still appear in English until full professional localization review.
 */

export type AppLocale = 'en' | 'hi' | 'mr' | 'ar';

export interface LocaleOption {
  value: AppLocale;
  label: string;
  nativeLabel: string;
  rtl: boolean;
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { value: 'en', label: 'EN', nativeLabel: 'English', rtl: false },
  { value: 'hi', label: 'HI', nativeLabel: 'हिन्दी', rtl: false },
  { value: 'mr', label: 'MR', nativeLabel: 'मराठी', rtl: false },
  { value: 'ar', label: 'AR', nativeLabel: 'العربية', rtl: true },
];

export type TranslationKey =
  | 'tab_home'
  | 'tab_crop'
  | 'tab_buyers'
  | 'tab_discover'
  | 'tab_requests'
  | 'tab_quotes'
  | 'tab_members'
  | 'tab_lots'
  | 'tab_orders'
  | 'tab_messages'
  | 'tab_ledger'
  | 'tab_profile'
  | 'ws_farmer'
  | 'ws_buyer'
  | 'ws_fpo'
  | 'mode_live'
  | 'mode_offline'
  | 'btn_sign_in'
  | 'btn_create_account'
  | 'btn_forgot_password'
  | 'btn_sign_out'
  | 'btn_delete_account'
  | 'btn_trade_tools'
  | 'btn_notifications_disputes'
  | 'btn_add_crop'
  | 'btn_browse_rfqs'
  | 'btn_open_messages'
  | 'btn_sync_now'
  | 'btn_offline_mode'
  | 'lbl_language'
  | 'lbl_partial_i18n_note'
  | 'lbl_quick_actions'
  | 'lbl_no_escrow'
  | 'lbl_no_paid_ai';

const STRINGS: Record<AppLocale, Record<TranslationKey, string>> = {
  en: {
    tab_home: 'Home',
    tab_crop: 'My Crop',
    tab_buyers: 'Buyers',
    tab_discover: 'Discover',
    tab_requests: 'Requests',
    tab_quotes: 'Quotes',
    tab_members: 'Members',
    tab_lots: 'Lots',
    tab_orders: 'Orders',
    tab_messages: 'Messages',
    tab_ledger: 'Ledger',
    tab_profile: 'Profile',
    ws_farmer: 'Farmer workspace',
    ws_buyer: 'Buyer workspace',
    ws_fpo: 'FPO workspace',
    mode_live: 'Live',
    mode_offline: 'Offline',
    btn_sign_in: 'Sign In',
    btn_create_account: 'Create Account',
    btn_forgot_password: 'Forgot / Reset Password',
    btn_sign_out: 'Sign Out',
    btn_delete_account: 'Delete Account',
    btn_trade_tools: 'Trade Tools (Cost • Compliance • Draft)',
    btn_notifications_disputes: 'Notifications & Disputes',
    btn_add_crop: 'Add Crop Lot / Offline Draft',
    btn_browse_rfqs: 'Browse Buyer RFQs & Matches',
    btn_open_messages: 'Open Messages',
    btn_sync_now: 'Sync Now',
    btn_offline_mode: 'Open Offline Draft Mode',
    lbl_language: 'App language',
    lbl_partial_i18n_note:
      'Core tabs and primary buttons are translated. Some secondary notices and server records remain in English.',
    lbl_quick_actions: 'Quick Actions',
    lbl_no_escrow: 'Record only — no escrow or payment custody.',
    lbl_no_paid_ai: 'Deterministic local tool — no paid AI API required. Human review required.',
  },
  hi: {
    tab_home: 'होम',
    tab_crop: 'मेरी फसल',
    tab_buyers: 'खरीदार',
    tab_discover: 'खोजें',
    tab_requests: 'अनुरोध',
    tab_quotes: 'कोटेशन',
    tab_members: 'सदस्य',
    tab_lots: 'लॉट',
    tab_orders: 'ऑर्डर',
    tab_messages: 'संदेश',
    tab_ledger: 'खाता बही',
    tab_profile: 'प्रोफ़ाइल',
    ws_farmer: 'किसान कार्यक्षेत्र',
    ws_buyer: 'खरीदार कार्यक्षेत्र',
    ws_fpo: 'FPO कार्यक्षेत्र',
    mode_live: 'लाइव',
    mode_offline: 'ऑफ़लाइन',
    btn_sign_in: 'साइन इन करें',
    btn_create_account: 'खाता बनाएं',
    btn_forgot_password: 'पासवर्ड भूल गए / रीसेट करें',
    btn_sign_out: 'साइन आउट',
    btn_delete_account: 'खाता हटाएं',
    btn_trade_tools: 'व्यापार उपकरण (लागत • अनुपालन • ड्राफ्ट)',
    btn_notifications_disputes: 'सूचनाएं और विवाद',
    btn_add_crop: 'फसल लॉट / ऑफ़लाइन ड्राफ्ट जोड़ें',
    btn_browse_rfqs: 'खरीदार RFQ और मैच देखें',
    btn_open_messages: 'संदेश खोलें',
    btn_sync_now: 'अभी सिंक करें',
    btn_offline_mode: 'ऑफ़लाइन ड्राफ्ट मोड खोलें',
    lbl_language: 'ऐप भाषा',
    lbl_partial_i18n_note:
      'मुख्य टैब और बटन अनुवादित हैं। कुछ सहायक सूचनाएं और सर्वर रिकॉर्ड अंग्रेज़ी में हैं (आंशिक अनुवाद)।',
    lbl_quick_actions: 'त्वरित कार्य',
    lbl_no_escrow: 'केवल रिकॉर्ड — कोई एस्क्रो या भुगतान अभिरक्षा नहीं।',
    lbl_no_paid_ai: 'नियम-आधारित स्थानीय उपकरण — कोई पेड AI API आवश्यक नहीं। समीक्षा आवश्यक है।',
  },
  mr: {
    tab_home: 'मुख्यपृष्ठ',
    tab_crop: 'माझे पीक',
    tab_buyers: 'खरेदीदार',
    tab_discover: 'शोध',
    tab_requests: 'मागण्या',
    tab_quotes: 'दरपत्रके',
    tab_members: 'सदस्य',
    tab_lots: 'लॉट्स',
    tab_orders: 'ऑर्डर',
    tab_messages: 'संदेश',
    tab_ledger: 'हिशोब नोंद',
    tab_profile: 'प्रोफाइल',
    ws_farmer: 'शेतकरी कार्यक्षेत्र',
    ws_buyer: 'खरेदीदार कार्यक्षेत्र',
    ws_fpo: 'FPO कार्यक्षेत्र',
    mode_live: 'लाईव्ह',
    mode_offline: 'ऑफलाईन',
    btn_sign_in: 'साइन इन करा',
    btn_create_account: 'खाते तयार करा',
    btn_forgot_password: 'पासवर्ड विसरलात / रीसेट करा',
    btn_sign_out: 'साइन आउट',
    btn_delete_account: 'खाते हटवा',
    btn_trade_tools: 'व्यापार साधने (खर्च • अनुपालन • मसुदा)',
    btn_notifications_disputes: 'सूचना आणि तक्रारी',
    btn_add_crop: 'पीक लॉट / ऑफलाईन मसुदा जोडा',
    btn_browse_rfqs: 'खरेदीदार RFQ आणि जुळण्या पहा',
    btn_open_messages: 'संदेश उघडा',
    btn_sync_now: 'आता सिंक करा',
    btn_offline_mode: 'ऑफलाईन मसुदा मोड उघडा',
    lbl_language: 'अ‍ॅप भाषा',
    lbl_partial_i18n_note:
      'मुख्य टॅब आणि बटणे अनुवादित आहेत. काही दुय्यम सूचना व सर्व्हर नोंदी इंग्रजीत आहेत (अंशतः अनुवाद).',
    lbl_quick_actions: 'जलद कृती',
    lbl_no_escrow: 'फक्त नोंद — कोणतेही एस्क्रो किंवा पेमेंट संरक्षण नाही.',
    lbl_no_paid_ai: 'नियम-आधारित स्थानिक साधन — पेड AI API आवश्यक नाही. तपासणी आवश्यक आहे.',
  },
  ar: {
    tab_home: 'الرئيسية',
    tab_crop: 'محصولي',
    tab_buyers: 'المشترون',
    tab_discover: 'استكشاف',
    tab_requests: 'الطلبات',
    tab_quotes: 'العروض',
    tab_members: 'الأعضاء',
    tab_lots: 'الدفعات',
    tab_orders: 'الطلبات',
    tab_messages: 'الرسائل',
    tab_ledger: 'السجل',
    tab_profile: 'الملف الشخصي',
    ws_farmer: 'مساحة المزارع',
    ws_buyer: 'مساحة المشتري',
    ws_fpo: 'مساحة الجمعية',
    mode_live: 'متصل',
    mode_offline: 'غير متصل',
    btn_sign_in: 'تسجيل الدخول',
    btn_create_account: 'إنشاء حساب',
    btn_forgot_password: 'نسيت كلمة المرور / إعادة تعيين',
    btn_sign_out: 'تسجيل الخروج',
    btn_delete_account: 'حذف الحساب',
    btn_trade_tools: 'أدوات التجارة (التكلفة • الامتثال • المسودة)',
    btn_notifications_disputes: 'الإشعارات والنزاعات',
    btn_add_crop: 'إضافة دفعة محصول / مسودة محلية',
    btn_browse_rfqs: 'تصفح طلبات الشراء والمطابقات',
    btn_open_messages: 'فتح الرسائل',
    btn_sync_now: 'مزامنة الآن',
    btn_offline_mode: 'فتح وضع المسودات دون اتصال',
    lbl_language: 'لغة التطبيق',
    lbl_partial_i18n_note:
      'تمت ترجمة علامات التبويب والأزرار الأساسية. تبقى بعض الإشعارات التفصيلية وبيانات الخادم باللغة الإنجليزية (ترجمة جزئية).',
    lbl_quick_actions: 'إجراءات سريعة',
    lbl_no_escrow: 'سجل يدوي فقط — لا يوجد ضمان مالي أو احتفاظ بالمدفوعات.',
    lbl_no_paid_ai: 'أداة محلية حتمية — لا يلزم واجهة ذكاء اصطناعي مدفوعة. تتطلب مراجعة بشرية.',
  },
};

export function translate(locale: AppLocale, key: TranslationKey): string {
  return STRINGS[locale]?.[key] ?? STRINGS.en[key];
}

export function isRtlLocale(locale: AppLocale): boolean {
  return locale === 'ar';
}
