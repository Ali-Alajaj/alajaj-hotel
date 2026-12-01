import type { Extra, RoomConfig, Seating } from '../store/stay'

/* All prices, figures, names and reviews on this site are placeholder data (see README). */

export const fmt = (n: number) => n.toLocaleString('en-US')
export const sar = (n: number) => `${fmt(Math.round(n))} ر.س`

export const BASE_NIGHT = 1240

export const labels = {
  seating: { none: 'بدون', salon: 'صالة', majlis: 'صالة ضيوف' } as Record<Seating, string>,
  extras: {
    balcony: 'شرفة',
    pool: 'مسبح خاص',
    kitchen: 'مطبخ صغير',
    desk: 'مكتب عمل',
    jacuzzi: 'جاكوزي',
    prayer: 'ركن صلاة',
  } as Record<Extra, string>,
}

export const prices = {
  bedroom: 460, // each after the first
  bathroom: 170, // each after the first
  seating: { none: 0, salon: 220, majlis: 290 } as Record<Seating, number>,
  extras: {
    balcony: 140,
    pool: 920,
    kitchen: 165,
    desk: 60,
    jacuzzi: 390,
    prayer: 0,
  } as Record<Extra, number>,
  child: 0,
  extraAdult: 210, // per adult above 2 per bedroom
  vat: 0.15,
}

export function nightsBetween(from: string | null, to: string | null) {
  if (!from || !to) return 0
  const a = new Date(from + 'T00:00:00')
  const b = new Date(to + 'T00:00:00')
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000))
}

export interface Line {
  label: string
  amount: number
}

export function priceLines(c: RoomConfig): { lines: Line[]; night: number } {
  const lines: Line[] = [{ label: 'السعر الأساسي لليلة (غرفة نوم وحمام)', amount: BASE_NIGHT }]
  if (c.bedrooms > 1)
    lines.push({ label: `غرف نوم إضافية × ${c.bedrooms - 1}`, amount: (c.bedrooms - 1) * prices.bedroom })
  if (c.bathrooms > 1)
    lines.push({ label: `حمامات إضافية × ${c.bathrooms - 1}`, amount: (c.bathrooms - 1) * prices.bathroom })
  if (c.seating !== 'none')
    lines.push({ label: `منطقة الجلوس: ${labels.seating[c.seating]}`, amount: prices.seating[c.seating] })
  for (const e of c.extras) lines.push({ label: labels.extras[e], amount: prices.extras[e] })
  const extraAdults = Math.max(0, c.adults - c.bedrooms * 2)
  if (extraAdults > 0)
    lines.push({ label: `بالغون إضافيون × ${extraAdults}`, amount: extraAdults * prices.extraAdult })
  const night = lines.reduce((s, l) => s + l.amount, 0)
  return { lines, night }
}

/* ---------- interview steps ---------- */
export const steps = [
  { key: 'bedrooms', title: 'كم عدد غرف النوم؟', hint: 'كل غرفة بسرير كبير وطاولتين جانبيتين.' },
  { key: 'bathrooms', title: 'كم عدد الحمامات؟', hint: 'أرضيات رخامية فاتحة، ومغطس أو دش مطري.' },
  { key: 'seating', title: 'أي منطقة جلوس تفضّل؟', hint: 'الصالة بأريكة للعائلة، وصالة الضيوف أوسع بجلسة حول طاولة منخفضة.' },
  { key: 'extras', title: 'ماذا تضيف إلى جناحك؟', hint: 'اختر ما تشاء، ويمكنك تعديله لاحقاً.' },
  { key: 'dates', title: 'كم ضيفاً، ومتى تصلون؟', hint: 'اختر يوم الوصول ثم يوم المغادرة.' },
  { key: 'summary', title: 'هذا جناحك', hint: 'راجع التفاصيل ثم انتقل إلى الحجز.' },
] as const

export const stepShort = ['الغرف', 'الحمامات', 'الجلوس', 'الإضافات', 'التواريخ', 'الملخّص']

/* ---------- presets ---------- */
export interface Suite {
  id: string
  name: string
  latin: string
  image: string
  blurb: string
  from: number
  size: number
  config: Partial<RoomConfig>
}
export const suites: Suite[] = [
  {
    id: 'single',
    name: 'جناح فردي',
    latin: 'Solo Suite',
    image: 'suite-solo',
    blurb: 'غرفة نوم واحدة، مكتب عمل، وشرفة تطل على المدينة. مناسب لرحلات العمل.',
    from: 1740,
    size: 58,
    config: { bedrooms: 1, bathrooms: 1, seating: 'salon', extras: ['desk', 'balcony'], adults: 1, children: 0 },
  },
  {
    id: 'family',
    name: 'جناح عائلي',
    latin: 'Family Suite',
    image: 'suite-family',
    blurb: 'ثلاث غرف نوم، حمامان، صالة ضيوف ومطبخ صغير ومسبح خاص في الحديقة. يتسع لعائلة من خمسة أشخاص.',
    from: 3925,
    size: 164,
    config: { bedrooms: 3, bathrooms: 2, seating: 'majlis', extras: ['kitchen', 'pool', 'prayer'], adults: 2, children: 3 },
  },
  {
    id: 'royal',
    name: 'جناح ملكي',
    latin: 'Royal Suite',
    image: 'suite-royal',
    blurb: 'أربع غرف نوم، ثلاثة حمامات، صالة ضيوف واسعة، مسبح وجاكوزي وشرفة على الكثبان. أكبر أجنحة العجاج وأهدأها.',
    from: 6105,
    size: 286,
    config: { bedrooms: 4, bathrooms: 3, seating: 'majlis', extras: ['balcony', 'pool', 'jacuzzi', 'prayer', 'kitchen'], adults: 4, children: 2 },
  },
]

/* ---------- tags & stats ---------- */
export interface Tag {
  label: string
  icon: 'coffee' | 'pool' | 'car' | 'spa' | 'guests' | 'clock' | 'kids' | 'bell' | 'shield' | 'desert' | 'bed' | 'prayer' | 'city' | 'gym' | 'parking' | 'wifi' | 'moon' | 'star' | 'award'
}
export const tagsA: Tag[] = [
  { label: 'إفطار حتى الظهر', icon: 'coffee' },
  { label: 'مسابح خاصة', icon: 'pool' },
  { label: 'استقبال من المطار', icon: 'car' },
  { label: 'سبا بالحجر الدافئ', icon: 'spa' },
  { label: 'أجنحة للعائلات', icon: 'guests' },
  { label: 'تسجيل خروج متأخر', icon: 'clock' },
  { label: 'نادي أطفال', icon: 'kids' },
  { label: 'كونسيرج على مدار الساعة', icon: 'bell' },
]
export const tagsB: Tag[] = [
  { label: '4.9 على Google', icon: 'star' },
  { label: 'إطلالات على الكثبان', icon: 'desert' },
  { label: 'أجنحة حتى أربع غرف', icon: 'bed' },
  { label: 'ركن صلاة في كل جناح', icon: 'prayer' },
  { label: 'مطعم على السطح', icon: 'city' },
  { label: 'نادٍ رياضي مفتوح دائماً', icon: 'gym' },
  { label: 'أفضل فندق أجنحة 2025', icon: 'award' },
  { label: 'مواقف خاصة', icon: 'parking' },
  { label: 'إنترنت سريع', icon: 'wifi' },
  { label: 'خدمة غرف ليلية', icon: 'moon' },
]

export const stats = [
  { value: 48, suffix: '', label: 'جناحاً وفيلا خاصة' },
  { value: 12400, suffix: '+', label: 'ضيف استقبلناهم هذا العام' },
  { value: 96, suffix: '٪', label: 'من ضيوفنا يعودون مرة أخرى' },
  { value: 24, suffix: '/7', label: 'كونسيرج يرد عليك في أي وقت' },
]

/* ---------- projects ---------- */
export interface Project {
  id: string
  title: string
  image: string
  year: number
  duration: string
  area: number
  cost: number
  summary: string
  scope: string[]
  review: { name: string; text: string; stars: number }
}
export const projects: Project[] = [
  {
    id: 'royal-renovation',
    title: 'تجديد الجناح الملكي',
    image: 'project-royal',
    year: 2026,
    duration: '14 أسبوعاً',
    area: 286,
    cost: 2840000,
    summary: 'أعدنا تصميم الجناح الملكي حول صالة واسعة بنوافذ من الأرض إلى السقف وأرضيات من الرخام الفاتح، مع مسبح يطل على الكثبان.',
    scope: ['نوافذ من الأرض إلى السقف', 'مسبح لا متناهي', 'إضاءة دافئة قابلة للتحكم', 'نوافذ عازلة للصوت'],
    review: { name: 'عبدالله المطيري', text: 'جلسنا في الصالة كل ليلة مع العيال لين وقت متأخر، والنوافذ الكبيرة فرقت كثير.', stars: 5 },
  },
  {
    id: 'palm-garden',
    title: 'حديقة النخيل الشرقية',
    image: 'project-garden',
    year: 2025,
    duration: '9 أسابيع',
    area: 1450,
    cost: 960000,
    summary: 'حديقة بين أجنحة الطابق الأرضي تضم 64 نخلة وممرات خرسانية فاتحة وجلسات ظل للقراءة والقهوة.',
    scope: ['64 نخلة مزروعة', 'ري بالتنقيط', 'إضاءة أرضية خافتة', 'جلسات ظل'],
    review: { name: 'نورة القحطاني', text: 'كل يوم الصبح آخذ قهوتي وأجلس في الحديقة تحت النخل، هادية وما فيها إزعاج.', stars: 5 },
  },
  {
    id: 'stone-spa',
    title: 'سبا الحجر',
    image: 'project-spa',
    year: 2025,
    duration: '11 أسبوعاً',
    area: 620,
    cost: 1720000,
    summary: 'سبا من الحجر الجيري الفاتح يضم حماماً بخارياً وأربع غرف علاج ومسبحاً داخلياً بإضاءة طبيعية من السقف.',
    scope: ['حمام بخاري', 'أربع غرف علاج', 'مسبح داخلي', 'غرفة استرخاء'],
    review: { name: 'ريم الشهري', text: 'جربت جلسة الحجر الدافئ وغفيت في نصها من الراحة. المكان نظيف وهادي.', stars: 5 },
  },
  {
    id: 'rooftop',
    title: 'مطعم السطح',
    image: 'project-rooftop',
    year: 2024,
    duration: '8 أسابيع',
    area: 540,
    cost: 1180000,
    summary: 'مطعم مفتوح على السطح بمظلات بيضاء وموقد مفتوح، يقدّم مطبخاً عالمياً مع إطلالة على أضواء المدينة.',
    scope: ['مظلات بيضاء', 'موقد مفتوح', '96 مقعداً', 'مطبخ مفتوح'],
    review: { name: 'فهد العتيبي', text: 'تعشينا فوق السطح وقت المغرب، الأكل حلو والجلسة أحلى. احجزوا طاولة قبل لأنه يزحم.', stars: 5 },
  },
  {
    id: 'family-wing',
    title: 'جناح العائلات',
    image: 'project-family',
    year: 2024,
    duration: '16 أسبوعاً',
    area: 1980,
    cost: 3260000,
    summary: 'اثنا عشر جناحاً عائلياً بغرف متصلة ومطابخ صغيرة وساحة لعب مظللة للأطفال.',
    scope: ['12 جناحاً عائلياً', 'غرف متصلة', 'ساحة لعب مظللة', 'مطابخ صغيرة'],
    review: { name: 'سارة الدوسري', text: 'العيال قضوا اليوم كله في ساحة اللعب وارتحنا حنا. إن شاء الله نرجع الإجازة الجاية.', stars: 5 },
  },
]

/* ---------- journey ---------- */
export const journey = [
  { n: '01', title: 'صمّم جناحك', text: 'اختر الغرف والجلسة والإضافات، وشاهد الجناح يتشكّل أمامك.' },
  { n: '02', title: 'أضِف تفاصيل إقامتك', text: 'إفطار في الجناح، سبا، استقبال من المطار، أو نادي أطفال. كلها بضغطة.' },
  { n: '03', title: 'أكّد الحجز', text: 'نراجع طلبك ونرسل لك التأكيد خلال ساعة.' },
  { n: '04', title: 'استقبال شخصي عند الوصول', text: 'تسجيل دخول في الجناح، وجناحك جاهز كما صمّمته تماماً.' },
]

/* ---------- breakfast ---------- */
export interface Dish {
  id: string
  name: string
  desc: string
  price: number
}
export const breakfast: { id: string; name: string; dishes: Dish[] }[] = [
  {
    id: 'hot',
    name: 'أطباق ساخنة',
    dishes: [
      { id: 'benedict', name: 'بيض بنديكت', desc: 'بيض مسلوق على خبز إنجليزي مع صلصة الهولنديز والسبانخ.', price: 48 },
      { id: 'pancakes', name: 'بان كيك بالتوت', desc: 'ثلاث طبقات مع توت طازج وشراب القيقب والزبدة.', price: 44 },
      { id: 'shakshuka', name: 'شكشوكة', desc: 'بيض مطهو مع الطماطم والفلفل الحلو، يقدّم بخبز محمّص.', price: 39 },
      { id: 'omelette', name: 'أومليت بالأعشاب', desc: 'ثلاث بيضات بالجبن والأعشاب، مع سلطة خضراء صغيرة.', price: 42 },
    ],
  },
  {
    id: 'bakery',
    name: 'المخبز',
    dishes: [
      { id: 'croissant', name: 'كرواسون بالزبدة', desc: 'زبدة فرنسية وعجينة تُترك ليلة كاملة قبل الخبز.', price: 22 },
      { id: 'sourdough', name: 'خبز العجينة المخمّرة', desc: 'يخبز كل صباح ويقدّم بالأفوكادو والليمون وبذور السمسم.', price: 34 },
      { id: 'granola', name: 'زبادي بالجرانولا', desc: 'زبادي يوناني وجرانولا محمّصة بالعسل وفواكه الموسم.', price: 29 },
    ],
  },
  {
    id: 'drinks',
    name: 'القهوة والعصائر',
    dishes: [
      { id: 'flatwhite', name: 'فلات وايت', desc: 'قهوة مختصة تُحمّص أسبوعياً، بحليب كامل أو حليب الشوفان.', price: 24 },
      { id: 'matcha', name: 'ماتشا لاتيه', desc: 'ماتشا يابانية مخفوقة يدوياً مع حليب ساخن أو بارد.', price: 26 },
      { id: 'juice', name: 'عصير برتقال طازج', desc: 'برتقال يُعصر عند الطلب، دون سكر مضاف.', price: 21 },
    ],
  },
]

/* ---------- services ---------- */
export const services = [
  { id: 'majlis', name: 'صالة خاصة للضيوف', price: 650, unit: 'للأمسية', text: 'صالة هادئة محجوزة لك ولضيوفك، مع قهوة مختصة وحلويات ومضيف خاص طوال الأمسية.' },
  { id: 'spa', name: 'السبا', price: 420, unit: 'للجلسة', text: 'تسعون دقيقة من التدليك بالحجر الدافئ وزيوت عطرية، مع حمام بخاري.' },
  { id: 'kids', name: 'نادي الأطفال', price: 150, unit: 'لليوم', text: 'ورش رسم وطين وألعاب في الظل، بإشراف مختصين من التاسعة حتى الخامسة.' },
  { id: 'airport', name: 'استقبال من المطار', price: 280, unit: 'للرحلة', text: 'سائق ينتظرك عند البوابة بسيارة فاخرة وماء بارد ومناديل معطّرة.' },
  { id: 'concierge', name: 'كونسيرج خاص', price: 0, unit: 'مجاناً', text: 'حجوزات المطاعم والجولات والتذاكر، عبر رسالة واحدة في أي وقت.' },
]

/* ---------- reviews ---------- */
export const RATING = 4.9
export const REVIEW_COUNT = 629
export const reviews = [
  { name: 'محمد الغامدي', badge: 'مرشد محلي', when: 'قبل أسبوع', tone: 'a', text: 'من أجمل الفنادق التي أقمت فيها. صممت الجناح من الموقع وأنا متردد، ولما وصلنا لقيته نفس اللي اخترته بالضبط، حتى ركن الصلاة. أنصح فيه.', initial: 'م' },
  { name: 'هند الزهراني', badge: 'ضيفة', when: 'قبل أسبوعين', tone: 'b', text: 'البيض بنديكت عندهم لذيذ والفلات وايت ممتاز، وطاقم الإفطار ما قصروا معنا.', initial: 'ه' },
  { name: 'خالد الشمري', badge: 'مرشد محلي', when: 'قبل 3 أسابيع', tone: 'c', text: 'حجزنا الجناح العائلي اللي فيه مسبح، والعيال ما بغوا يطلعون منه. الجناح نظيف وهادي.', initial: 'خ' },
  { name: 'لمى العنزي', badge: 'ضيفة', when: 'قبل شهر', tone: 'a', text: 'جلسة الحجر الدافئ في السبا تستاهل. وطلعنا الشرفة وقت الغروب والكثبان قدامنا، منظر حلو مرة.', initial: 'ل' },
  { name: 'عمر الحربي', badge: 'ضيف', when: 'قبل شهر', tone: 'b', text: 'السواق كان ينتظرنا عند البوابة، وسجلنا دخول في الجناح على طول. وأي شي نطلبه من الكونسيرج يردون بسرعة.', initial: 'ع' },
  { name: 'أسماء البقمي', badge: 'مرشدة محلية', when: 'قبل شهرين', tone: 'c', text: 'ألوان الجناح فاتحة والخشب طبيعي، والإضاءة مريحة بالليل. كان ودي الشرفة أكبر شوي، بس بشكل عام مرتاحين.', initial: 'أ' },
]

/* ---------- FAQ ---------- */
export const faq = [
  { q: 'هل يتغيّر السعر بعد تصميم الجناح؟', a: 'السعر الذي تراه في الملخّص هو سعر الليلة شاملاً كل اختياراتك، وتضاف إليه ضريبة القيمة المضافة 15٪ فقط.' },
  { q: 'متى يبدأ تسجيل الدخول والخروج؟', a: 'تسجيل الدخول من الساعة 3 عصراً، والخروج حتى الساعة 12 ظهراً. يمكن طلب خروج متأخر حتى 4 عصراً حسب التوفر.' },
  { q: 'هل يمكنني تعديل الجناح بعد الحجز؟', a: 'نعم، حتى 72 ساعة قبل الوصول. افتح المصمّم من جديد وعدّل ما تشاء، وسنرسل لك السعر الجديد.' },
  { q: 'هل الإفطار مشمول؟', a: 'الإفطار اليومي للبالغين مشمول في كل الأجنحة. الأطباق التي تضيفها من القائمة تقدّم لك في الجناح حسب الموعد الذي تختاره.' },
  { q: 'هل تقبلون الحيوانات الأليفة؟', a: 'نرحّب بالحيوانات الأليفة الصغيرة في أجنحة الحديقة فقط، مع إشعار مسبق.' },
]

/* ---------- contact & footer (placeholders until the real details exist) ---------- */
export const CONTACT = {
  phone: '920 000 000',
  phoneHref: '+966920000000',
  whatsapp: '+966 50 000 0000',
  email: 'stay@alajajhotel.sa',
  address: 'الرياض، المملكة العربية السعودية',
  hours: 'الاستقبال مفتوح 24 ساعة، طوال الأسبوع',
}

export const footerCols: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'الإقامة',
    links: [
      { label: 'صمّم جناحك', href: '#design' },
      { label: 'الأجنحة الجاهزة', href: '#suites' },
      { label: 'الإفطار', href: '#breakfast' },
      { label: 'الخدمات', href: '#services' },
      { label: 'احجز الآن', href: '/book' },
    ],
  },
  {
    title: 'الفندق',
    links: [
      { label: 'من نحن', href: '#top' },
      { label: 'مشاريعنا', href: '#projects' },
      { label: 'كيف نعمل', href: '#journey' },
      { label: 'آراء الضيوف', href: '#reviews' },
      { label: 'الوظائف', href: '#top' },
    ],
  },
  {
    title: 'المساعدة',
    links: [
      { label: 'الأسئلة الشائعة', href: '#faq' },
      { label: 'سياسة الإلغاء', href: '#faq' },
      { label: 'تواصل معنا', href: '#contact' },
      { label: 'الشركات والفعاليات', href: '#contact' },
      { label: 'بطاقات الهدايا', href: '#contact' },
    ],
  },
]

/* ---------- phone country codes for the booking form (Saudi Arabia first, the default) ---------- */
export const COUNTRIES: { code: string; name: string; dial: string }[] = [
  { code: 'SA', name: 'السعودية', dial: '+966' },
  { code: 'AE', name: 'الإمارات', dial: '+971' },
  { code: 'KW', name: 'الكويت', dial: '+965' },
  { code: 'QA', name: 'قطر', dial: '+974' },
  { code: 'BH', name: 'البحرين', dial: '+973' },
  { code: 'OM', name: 'عُمان', dial: '+968' },
  { code: 'EG', name: 'مصر', dial: '+20' },
  { code: 'JO', name: 'الأردن', dial: '+962' },
  { code: 'LB', name: 'لبنان', dial: '+961' },
  { code: 'IQ', name: 'العراق', dial: '+964' },
  { code: 'YE', name: 'اليمن', dial: '+967' },
  { code: 'SD', name: 'السودان', dial: '+249' },
  { code: 'MA', name: 'المغرب', dial: '+212' },
  { code: 'DZ', name: 'الجزائر', dial: '+213' },
  { code: 'TN', name: 'تونس', dial: '+216' },
  { code: 'TR', name: 'تركيا', dial: '+90' },
  { code: 'GB', name: 'المملكة المتحدة', dial: '+44' },
  { code: 'US', name: 'الولايات المتحدة', dial: '+1' },
  { code: 'FR', name: 'فرنسا', dial: '+33' },
  { code: 'DE', name: 'ألمانيا', dial: '+49' },
]

export const ARRIVAL_TIMES = ['قبل الظهر (دخول مبكر عند التوفر)', 'بين 12 و 2 ظهراً', 'بين 2 و 6 مساءً', 'بين 6 و 10 مساءً', 'بعد 10 مساءً']
