export const restaurantData = {
  name: 'Restaurant Yummy',
  rating: 4.8,
  address: 'شارع النيل، القاهرة',
  phone: '+20-100-123-4567',
  deliveryTime: '30-45',
  deliveryFee: 15,
};

export const menuCategories = [
  { id: 1, name: 'المقبلات', icon: '🥗' },
  { id: 2, name: 'الأطباق الرئيسية', icon: '🍽️' },
  { id: 3, name: 'الشاي والقهوة', icon: '☕' },
  { id: 4, name: 'الحلويات', icon: '🍰' },
];

export const menuItems = [
  {
    id: 1,
    name: 'حمص بالطحينة',
    category: 1,
    price: 35,
    description: 'حمص ناعم مع طحينة وزيت الزيتون',
    image: '🫘',
  },
  {
    id: 2,
    name: 'باذنجان مخلل',
    category: 1,
    price: 40,
    description: 'باذنجان طازج مع ثوم وليمون',
    image: '🍆',
  },
  {
    id: 3,
    name: 'شاورما الدجاج',
    category: 2,
    price: 45,
    description: 'دجاج مشوي مع خضار وصلصة',
    image: '🍗',
  },
  {
    id: 4,
    name: 'كبسة اللحم',
    category: 2,
    price: 55,
    description: 'أرز مع لحم بقري مشوي وبهارات',
    image: '🍚',
  },
  {
    id: 5,
    name: 'سمك مشوي',
    category: 2,
    price: 60,
    description: 'سمك طازج مشوي مع ليمون وأعشاب',
    image: '🐟',
  },
  {
    id: 6,
    name: 'قهوة عربية',
    category: 3,
    price: 10,
    description: 'قهوة عربية ساخنة مع هيل',
    image: '☕',
  },
  {
    id: 7,
    name: 'شاي نعناع',
    category: 3,
    price: 8,
    description: 'شاي أسود مع أوراق نعناع طازج',
    image: '🍵',
  },
  {
    id: 8,
    name: 'كنافة بالقشدة',
    category: 4,
    price: 30,
    description: 'كنافة مقرمشة مع قشدة ومكسرات',
    image: '🍰',
  },
  {
    id: 9,
    name: 'عم علي',
    category: 4,
    price: 25,
    description: 'حلوى مصرية تقليدية بالخبز والقشدة',
    image: '🍮',
  },
];

export const defaultOrders = [
  {
    id: 'ORD001',
    items: [
      { name: 'شاورما الدجاج', quantity: 2, price: 45 },
      { name: 'عصير برتقال', quantity: 1, price: 20 },
    ],
    total: 110,
    date: '2024-04-10',
    status: 'delivered',
  },
  {
    id: 'ORD002',
    items: [
      { name: 'حمص بالطحينة', quantity: 1, price: 35 },
      { name: 'قهوة عربية', quantity: 2, price: 10 },
    ],
    total: 55,
    date: '2024-04-08',
    status: 'delivered',
  },
];
