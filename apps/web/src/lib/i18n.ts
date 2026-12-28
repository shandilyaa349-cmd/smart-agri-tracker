/**
 * Multilingual readiness foundation (EN, HI, MR, AR with RTL toggle on <html>).
 */

export type LocaleCode = 'en' | 'hi' | 'mr' | 'ar';

export interface LocaleOption {
  code: LocaleCode;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const LOCALE_OPTIONS: LocaleOption[] = [
  { code: 'en', label: 'EN', nativeLabel: 'English', dir: 'ltr' },
  { code: 'hi', label: 'HI', nativeLabel: 'हिन्दी', dir: 'ltr' },
  { code: 'mr', label: 'MR', nativeLabel: 'मराठी', dir: 'ltr' },
  { code: 'ar', label: 'AR', nativeLabel: 'العربية', dir: 'rtl' },
];

type TranslationKeys = {
  brandTag: string;
  navCatalog: string;
  navCategories: string;
  navDemands: string;
  navSuppliers: string;
  navLanes: string;
  navIntelligence: string;
  navAbout: string;
  navSignIn: string;
  navRegister: string;
  navWorkspace: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroBuyCta: string;
  heroSellCta: string;
  heroPoolCta: string;
  heroSearchPlaceholder: string;
  heroSearchBtn: string;
  heroChipFree: string;
  heroChipConsent: string;
  heroChipEscrow: string;
  facilitatorBanner: string;
  facilitatorNoticeTitle: string;
  facilitatorNoticeBody: string;
  liveSupplyEyebrow: string;
  liveSupplyTitle: string;
  liveSupplyLead: string;
  browseAllCatalog: string;
  viewLotBtn: string;
  activeRfqsEyebrow: string;
  activeRfqsTitle: string;
  activeRfqsLead: string;
  viewAllRfqs: string;
  inspectMatchBtn: string;
  laneEyebrow: string;
  laneTitle: string;
  laneBody: string;
  laneExploreBtn: string;
  laneCostBtn: string;
  principlesEyebrow: string;
  principlesTitle: string;
  p1Title: string;
  p1Body: string;
  p2Title: string;
  p2Body: string;
  p3Title: string;
  p3Body: string;
  darkMode: string;
  lightMode: string;
};

export const DICTIONARY: Record<LocaleCode, TranslationKeys> = {
  en: {
    brandTag: 'Working Title · B2B Agri Facilitator',
    navCatalog: 'Catalog',
    navCategories: 'Categories',
    navDemands: 'Demands',
    navSuppliers: 'Suppliers',
    navLanes: 'Lanes',
    navIntelligence: 'Intelligence',
    navAbout: 'About',
    navSignIn: 'Sign in',
    navRegister: 'Register',
    navWorkspace: 'Workspace',
    heroEyebrow: 'India & Global Agricultural Trade',
    heroTitle: 'Direct agricultural trade, grounded in verified records.',
    heroSubtitle:
      'Connecting Indian farmers, FPOs, domestic buyers, and global importers with transparent lot specifications, consent-backed pooling, and deterministic matching.',
    heroBuyCta: 'I want to buy',
    heroSellCta: 'I want to sell',
    heroPoolCta: 'Pool via FPO',
    heroSearchPlaceholder: 'Search crops, varieties, origin (e.g. G9 Cavendish, Banana, Nashik)',
    heroSearchBtn: 'Search Catalog',
    heroChipFree: 'Free core discovery & RFQ matching',
    heroChipConsent: 'Consent-backed FPO aggregation',
    heroChipEscrow: 'Zero escrow / zero payment custody',
    facilitatorBanner:
      'Independent facilitator model: zero escrow, zero payment custody, zero unverified government endorsement badges.',
    facilitatorNoticeTitle: 'Independent Software Facilitator (Working Title: Farmer-to-World)',
    facilitatorNoticeBody:
      'Listings and buyer requests come directly from the connected API — zero fabricated buyer counters or fake tickers. Records labeled Synthetic are pre-launch fixture data. No escrow, payment custody, or government endorsement badges.',
    liveSupplyEyebrow: 'Live Supply',
    liveSupplyTitle: 'Approved Crop Listings',
    liveSupplyLead: 'Moderated produce lots published by farmers, FPOs, and exporters.',
    browseAllCatalog: 'Browse full catalog',
    viewLotBtn: 'View lot',
    activeRfqsEyebrow: 'Active Purchase Requirements',
    activeRfqsTitle: 'Open Buyer Demands (RFQs)',
    activeRfqsLead: 'Structured volume, grade, and delivery-window requests matched deterministically.',
    viewAllRfqs: 'View all RFQs',
    inspectMatchBtn: 'Inspect & Match',
    laneEyebrow: 'Reference Pilot Corridor',
    laneTitle: 'India → UAE (G9 Cavendish Banana)',
    laneBody:
      'Models smallholder pooling from Maharashtra FPOs (4 consenting farmers × 5 MT = 20 MT) into export-grade carton specifications for Gulf buyers with collection weights, grading records, versioned quotes, and landed-cost estimation.',
    laneExploreBtn: 'Explore India → UAE Lane',
    laneCostBtn: 'Run Landed-Cost Estimator',
    principlesEyebrow: 'Built for Trust & Clarity',
    principlesTitle: 'Three principles behind every screen',
    p1Title: 'Multi-role workflows',
    p1Body: 'Dedicated portals for Farmers, FPO Managers, Buyers, Exporters, Service Partners, and Moderators — isolated by organization membership.',
    p2Title: 'Honest verification records',
    p2Body: 'Every check lists source, scope, checked date, and expiry. Unverified uploads are labeled clearly — never disguised with fake badges.',
    p3Title: 'No paid AI API required',
    p3Body: 'Eight deterministic intelligence tools assist with drafting, compliance checklists, landed-cost math, and match explanations with human review.',
    darkMode: 'Analyst Dark',
    lightMode: 'Mist Light',
  },
  hi: {
    brandTag: 'कार्यकारी शीर्षक · बी2बी कृषि मंच',
    navCatalog: 'कैटलॉग',
    navCategories: 'श्रेणियाँ',
    navDemands: 'मांग (RFQ)',
    navSuppliers: 'आपूर्तिकर्ता',
    navLanes: 'व्यापार मार्ग',
    navIntelligence: 'इंटेलिजेंस',
    navAbout: 'परिचय',
    navSignIn: 'लॉग इन',
    navRegister: 'पंजीकरण',
    navWorkspace: 'वर्कस्पेस',
    heroEyebrow: 'भारत और वैश्विक कृषि व्यापार',
    heroTitle: 'सत्यापित रिकॉर्ड पर आधारित सीधा कृषि व्यापार।',
    heroSubtitle:
      'किसानों, FPO, घरेलू खरीदारों और वैश्विक आयातकों को स्पष्ट लॉट विवरण, सहमति-आधारित पूलिंग और नियम-आधारित मिलान से जोड़ना।',
    heroBuyCta: 'मुझे खरीदना है',
    heroSellCta: 'मुझे बेचना है',
    heroPoolCta: 'FPO पूलिंग',
    heroSearchPlaceholder: 'फसल, किस्म या क्षेत्र खोजें (जैसे G9 केला, जलगांव)',
    heroSearchBtn: 'खोजें',
    heroChipFree: 'निःशुल्क खोज और RFQ मिलान',
    heroChipConsent: 'सहमति-आधारित FPO एकत्रीकरण',
    heroChipEscrow: 'कोई एस्क्रो या भुगतान अभिरक्षा नहीं',
    facilitatorBanner:
      'स्वतंत्र सुविधा मॉडल: कोई एस्क्रो नहीं, कोई भुगतान अभिरक्षा नहीं, कोई असत्यापित सरकारी बैज नहीं।',
    facilitatorNoticeTitle: 'स्वतंत्र सॉफ़्टवेयर सुविधा मंच (Farmer-to-World)',
    facilitatorNoticeBody:
      'नीचे दी गई सभी लिस्टिंग और मांगें सीधे कनेक्टेड API से आती हैं — कोई नकली काउंटर या डेटा नहीं। Synthetic लेबल वाले रिकॉर्ड केवल परीक्षण के लिए हैं।',
    liveSupplyEyebrow: 'सक्रिय आपूर्ति',
    liveSupplyTitle: 'स्वीकृत फसल लिस्टिंग',
    liveSupplyLead: 'किसानों, FPO और निर्यातकों द्वारा प्रकाशित समीक्षित उत्पाद लॉट।',
    browseAllCatalog: 'पूरा कैटलॉग देखें',
    viewLotBtn: 'लॉट देखें',
    activeRfqsEyebrow: 'सक्रिय खरीद आवश्यकताएं',
    activeRfqsTitle: 'खुली खरीदार मांगें (RFQs)',
    activeRfqsLead: 'मात्रा, ग्रेड और डिलीवरी अवधि के आधार पर पारदर्शी मिलान।',
    viewAllRfqs: 'सभी RFQ देखें',
    inspectMatchBtn: 'जाँचें और मिलाएँ',
    laneEyebrow: 'पायलट व्यापार मार्ग',
    laneTitle: 'भारत → यूएई (G9 कैवेंडिश केला)',
    laneBody: 'महाराष्ट्र के 4 सहमत किसानों (4 × 5 MT = 20 MT) की फसल को एकत्र कर निर्यात ग्रेड कार्टन, वज़न और लागत अनुमान के साथ जोड़ने का मॉडल।',
    laneExploreBtn: 'भारत → यूएई मार्ग देखें',
    laneCostBtn: 'लैंडेड कॉस्ट अनुमान लगाएँ',
    principlesEyebrow: 'विश्वास और स्पष्टता',
    principlesTitle: 'हर स्क्रीन के पीछे तीन सिद्धांत',
    p1Title: 'बहु-भूमिका वर्कफ़्लो',
    p1Body: 'किसान, FPO, खरीदार, निर्यातक, सेवा भागीदार और मॉडरेटर के लिए अलग सुरक्षित पोर्टल।',
    p2Title: 'ईमानदार सत्यापन रिकॉर्ड',
    p2Body: 'हर जाँच में स्रोत, दायरा और समाप्ति तिथि दिखती है। कोई नकली सरकारी सील नहीं।',
    p3Title: 'किसी सशुल्क AI API की आवश्यकता नहीं',
    p3Body: 'आठ नियम-आधारित टूल्स मानव समीक्षा के साथ ड्राफ्ट और लागत गणना में मदद करते हैं।',
    darkMode: 'डार्क मोड',
    lightMode: 'लाइट मोड',
  },
  mr: {
    brandTag: 'कार्यकारी नाव · बी2बी कृषी मंच',
    navCatalog: 'कॅटलॉग',
    navCategories: 'प्रकार',
    navDemands: 'मागणी (RFQ)',
    navSuppliers: 'पुरवठादार',
    navLanes: 'व्यापार मार्ग',
    navIntelligence: 'इंटेलिजन्स',
    navAbout: 'माहिती',
    navSignIn: 'साइन इन',
    navRegister: 'नोंदणी',
    navWorkspace: 'वर्कस्पेस',
    heroEyebrow: 'भारत आणि जागतिक कृषी व्यापार',
    heroTitle: 'पडताळलेल्या नोंदींवर आधारित थेट कृषी व्यापार.',
    heroSubtitle:
      'शेतकरी, FPO, देशांतर्गत खरेदीदार आणि जागतिक आयातदारांना पारदर्शक लॉट तपशील, संमती-आधारित पूलिंग आणि नियम-आधारित जुळणीसह जोडतो.',
    heroBuyCta: 'मला खरेदी करायचे आहे',
    heroSellCta: 'मला विकायचे आहे',
    heroPoolCta: 'FPO पूलिंग',
    heroSearchPlaceholder: 'पीक, जात किंवा भाग शोधा (उदा. G9 केळी, जळगाव)',
    heroSearchBtn: 'शोधा',
    heroChipFree: 'मोफत शोध व RFQ जुळणी',
    heroChipConsent: 'संमती-आधारित FPO संकलन',
    heroChipEscrow: 'कोणतेही एस्क्रो किंवा पेमेंट ताब्यात नाही',
    facilitatorBanner:
      'स्वतंत्र सुविधा मॉडेल: कोणतेही एस्क्रो नाही, पेमेंट ताब्यात नाही, कोणतेही असत्यापित सरकारी बॅज नाहीत.',
    facilitatorNoticeTitle: 'स्वतंत्र सॉफ्टवेअर सुविधा मंच (Farmer-to-World)',
    facilitatorNoticeBody:
      'खालील सर्व लिस्टिंग व मागण्या थेट API मधून येतात — कोणतेही खोटे आकडे नाहीत. Synthetic लेबल असलेले रेकॉर्ड फक्त चाचणीसाठी आहेत.',
    liveSupplyEyebrow: 'थेट पुरवठा',
    liveSupplyTitle: 'मंजूर पीक लिस्टिंग',
    liveSupplyLead: 'शेतकरी, FPO व निर्यातदारांनी प्रकाशित केलेले लॉट्स.',
    browseAllCatalog: 'संपूर्ण कॅटलॉग पहा',
    viewLotBtn: 'लॉट पहा',
    activeRfqsEyebrow: 'सक्रिय खरेदी मागण्या',
    activeRfqsTitle: 'खुल्या खरेदीदार मागण्या (RFQs)',
    activeRfqsLead: 'प्रमाण, ग्रेड व डिलिव्हरी कालावधीनुसार स्पष्ट जुळणी.',
    viewAllRfqs: 'सर्व RFQ पहा',
    inspectMatchBtn: 'तपासा व जुळवा',
    laneEyebrow: 'पायलट व्यापार मार्ग',
    laneTitle: 'भारत → युएई (G9 केळी)',
    laneBody: 'महाराष्ट्रातील ४ संमती देणाऱ्या शेतकऱ्यांचे (४ × ५ MT = २० MT) संकलन, प्रतवारी आणि खर्च अंदाजासह निर्यात प्रक्रिया.',
    laneExploreBtn: 'भारत → युएई मार्ग पहा',
    laneCostBtn: 'खर्च अंदाज काढा',
    principlesEyebrow: 'विश्वास आणि पारदर्शकता',
    principlesTitle: 'प्रत्येक स्क्रीनमागील तीन तत्त्वे',
    p1Title: 'बहु-भूमिका पोर्टल्स',
    p1Body: 'शेतकरी, FPO, खरेदीदार, निर्यातदार व नियंत्रकांसाठी स्वतंत्र सुरक्षित कार्यक्षेत्रे.',
    p2Title: 'प्रामाणिक पडताळणी नोंदी',
    p2Body: 'प्रत्येक नोंदीत स्रोत, व्याप्ती व मुदत दिसते. कोणतेही बनावट सरकारी बॅज नाहीत.',
    p3Title: 'सशुल्क AI API शिवाय',
    p3Body: 'आठ नियम-आधारित साधने मानवी पुनरावलोकनासह मसुदे व खर्च मोजणीस मदत करतात.',
    darkMode: 'डार्क मोड',
    lightMode: 'लाइट मोड',
  },
  ar: {
    brandTag: 'عنوان مؤقت · منصة تجارة زراعية',
    navCatalog: 'الكتالوج',
    navCategories: 'الفئات',
    navDemands: 'طلبات الشراء',
    navSuppliers: 'الموردون',
    navLanes: 'المسارات',
    navIntelligence: 'التحليل الذكي',
    navAbout: 'حول المنصة',
    navSignIn: 'تسجيل الدخول',
    navRegister: 'إنشاء حساب',
    navWorkspace: 'مساحة العمل',
    heroEyebrow: 'التجارة الزراعية بين الهند والعالم',
    heroTitle: 'تجارة زراعية مباشرة مبنية على سجلات موثقة.',
    heroSubtitle:
      'ربط المزارعين ومنظمات المنتجين والمشترين والمستوردين العالميين بمواصفات واضحة للدفعات وتجميع بموافقة الأعضاء ومطابقة شفافة.',
    heroBuyCta: 'أريد الشراء',
    heroSellCta: 'أريد البيع',
    heroPoolCta: 'تجميع عبر FPO',
    heroSearchPlaceholder: 'ابحث عن المحصول أو الصنف أو المنشأ (مثل موز كافنديش G9)',
    heroSearchBtn: 'ابحث في الكتالوج',
    heroChipFree: 'اكتشاف ومطابقة مجانية',
    heroChipConsent: 'تجميع بموافقة صريحة من الأعضاء',
    heroChipEscrow: 'بدون حساب ضمان أو حفظ أموال',
    facilitatorBanner:
      'نموذج وسيط تقني مستقل: لا يوجد حساب ضمان، ولا حفظ للأموال، ولا شارات حكومية غير موثقة.',
    facilitatorNoticeTitle: 'وسيط برمجي مستقل (الاسم المؤقت: Farmer-to-World)',
    facilitatorNoticeBody:
      'تُحمَّل جميع القوائم وطلبات الشراء مباشرة من واجهة البرمجة دون أي عدادات وهمية. السجلات الموسومة بـ Synthetic هي بيانات اختبار تجريبية فقط.',
    liveSupplyEyebrow: 'العروض المتاحة',
    liveSupplyTitle: 'قوائم المحاصيل المعتمدة',
    liveSupplyLead: 'دفعات زراعية مراجعة ومنشورة من المزارعين ومنظمات المنتجين والمصدرين.',
    browseAllCatalog: 'تصفح الكتالوج الكامل',
    viewLotBtn: 'عرض الدفعة',
    activeRfqsEyebrow: 'متطلبات الشراء النشطة',
    activeRfqsTitle: 'طلبات الشراء المفتوحة (RFQ)',
    activeRfqsLead: 'طلبات محددة بالكمية والدرجة وموعد التسليم مع مطابقة شفافة.',
    viewAllRfqs: 'عرض جميع الطلبات',
    inspectMatchBtn: 'فحص ومطابقة',
    laneEyebrow: 'مسار تجريبي مرجعي',
    laneTitle: 'الهند ← الإمارات (موز كافنديش G9)',
    laneBody:
      'نموذج لتجميع إنتاج ٤ مزارعين متوافقين في ماهاراشترا (٤ × ٥ طن = ٢٠ طن) في عبوات تصديرية مع سجلات الوزن والفرز وتقدير التكلفة الإجمالية.',
    laneExploreBtn: 'استكشف مسار الهند ← الإمارات',
    laneCostBtn: 'تشغيل حاسبة التكلفة الواصلة',
    principlesEyebrow: 'الثقة والوضوح',
    principlesTitle: 'ثلاثة مبادئ خلف كل شاشة',
    p1Title: 'مساحات عمل متعددة الأدوار',
    p1Body: 'بوابات مخصصة ومعزولة للمزارعين ومنظمات المنتجين والمشترين والمصدرين وشركاء الخدمات والمشرفين.',
    p2Title: 'سجلات تحقق صادقة',
    p2Body: 'يعرض كل فحص المصدر والنطاق وتاريخ التحقق والانتهاء دون أي شارات حكومية مزيفة.',
    p3Title: 'لا حاجة لواجهة ذكاء اصطناعي مدفوعة',
    p3Body: 'ثماني أدوات حتمية محلية للمسودات وقوائم الامتثال وحساب التكلفة مع مراجعة بشرية إلزامية.',
    darkMode: 'الوضع الداكن',
    lightMode: 'الوضع الفاتح',
  },
};
