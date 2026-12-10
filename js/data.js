// PricePulse Core Configurations & Metadata
// Supported currencies with conversion multipliers relative to USD base
const CURRENCIES = {
  USD: { symbol: '$', rate: 1.0, name: 'USD - US Dollar', flag: '🇺🇸', code: 'USD' },
  INR: { symbol: '₹', rate: 84.5, name: 'INR - Indian Rupee', flag: '🇮🇳', code: 'INR' },
  EUR: { symbol: '€', rate: 0.92, name: 'EUR - Euro', flag: '🇪🇺', code: 'EUR' },
  GBP: { symbol: '£', rate: 0.79, name: 'GBP - British Pound', flag: '🇬🇧', code: 'GBP' },
  VES: { symbol: 'Bs.', rate: 45.0, name: 'VES - Bolívar Venezolano', flag: '🇻🇪', code: 'VES' }
};

// Supported Countries / Regional Markets with default currencies & stores
const COUNTRIES = {
  US: {
    code: 'US',
    name: 'United States',
    shortName: 'USA',
    flag: '🇺🇸',
    currency: 'USD',
    currencySymbol: '$',
    storeCount: 6,
    popularStores: 'Amazon, Best Buy, Walmart, Target, eBay, B&H Photo'
  },
  IN: {
    code: 'IN',
    name: 'India',
    shortName: 'India',
    flag: '🇮🇳',
    currency: 'INR',
    currencySymbol: '₹',
    storeCount: 8,
    popularStores: 'Flipkart, Amazon India, Croma, Reliance, Tata CLiQ, Myntra, Nykaa, Snapdeal'
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    shortName: 'UK',
    flag: '🇬🇧',
    currency: 'GBP',
    currencySymbol: '£',
    storeCount: 2,
    popularStores: 'Amazon UK, eBay UK'
  },
  VE: {
    code: 'VE',
    name: 'Venezuela',
    shortName: 'Venezuela',
    flag: '🇻🇪',
    currency: 'USD',
    currencySymbol: '$',
    storeCount: 5,
    popularStores: 'MercadoLibre, Daka, Multimax, Traki, Farmatodo'
  },
  GLOBAL: {
    code: 'GLOBAL',
    name: 'Global (All Stores)',
    shortName: 'Global',
    flag: '🌐',
    currency: 'USD',
    currencySymbol: '$',
    storeCount: 18,
    popularStores: 'All verified global & regional retailers'
  }
};

const STORES = [
  { id: 'amazon',       name: 'Amazon',          color: '#FF9900', badgeClass: 'store-amazon',       icon: 'ri-amazon-line',         countries: ['US', 'IN', 'GB', 'GLOBAL'] },
  { id: 'bestbuy',      name: 'Best Buy',        color: '#0046BE', badgeClass: 'store-bestbuy',      icon: 'ri-shopping-cart-2-line', countries: ['US', 'GLOBAL'] },
  { id: 'walmart',      name: 'Walmart',         color: '#0071DC', badgeClass: 'store-walmart',      icon: 'ri-store-2-line',        countries: ['US', 'GLOBAL'] },
  { id: 'ebay',         name: 'eBay',            color: '#E53238', badgeClass: 'store-ebay',         icon: 'ri-auction-line',        countries: ['US', 'GB', 'GLOBAL'] },
  { id: 'target',       name: 'Target',          color: '#CC0000', badgeClass: 'store-target',       icon: 'ri-focus-3-line',        countries: ['US', 'GLOBAL'] },
  { id: 'bhphoto',      name: 'B&H Photo',       color: '#00833E', badgeClass: 'store-bhphoto',      icon: 'ri-camera-lens-line',    countries: ['US', 'GLOBAL'] },
  { id: 'mercadolibre', name: 'MercadoLibre',    color: '#FFE600', badgeClass: 'store-mercadolibre', icon: 'ri-shopping-bag-3-line', countries: ['VE', 'GLOBAL'] },
  { id: 'daka',         name: 'Daka',            color: '#FFB800', badgeClass: 'store-daka',         icon: 'ri-tv-line',             countries: ['VE', 'GLOBAL'] },
  { id: 'multimax',     name: 'Multimax Store',  color: '#E60000', badgeClass: 'store-multimax',     icon: 'ri-device-line',         countries: ['VE', 'GLOBAL'] },
  { id: 'traki',        name: 'Traki',           color: '#FF6B00', badgeClass: 'store-traki',        icon: 'ri-shirt-line',          countries: ['VE', 'GLOBAL'] },
  { id: 'farmatodo',    name: 'Farmatodo',       color: '#004B87', badgeClass: 'store-farmatodo',    icon: 'ri-heart-pulse-line',    countries: ['VE', 'GLOBAL'] },
  { id: 'flipkart',     name: 'Flipkart',        color: '#2874F0', badgeClass: 'store-flipkart',     icon: 'ri-shopping-bag-3-line', countries: ['IN', 'GLOBAL'] },
  { id: 'croma',        name: 'Croma',           color: '#6DB33F', badgeClass: 'store-croma',        icon: 'ri-smartphone-line',     countries: ['IN', 'GLOBAL'] },
  { id: 'reliance',     name: 'Reliance Digital', color: '#E03A3E', badgeClass: 'store-reliance',    icon: 'ri-flashlight-line',     countries: ['IN', 'GLOBAL'] },
  { id: 'tatacliq',     name: 'Tata CLiQ',       color: '#5F259F', badgeClass: 'store-tatacliq',     icon: 'ri-store-3-line',        countries: ['IN', 'GLOBAL'] },
  { id: 'myntra',       name: 'Myntra',          color: '#FF3F6C', badgeClass: 'store-myntra',       icon: 'ri-shirt-line',          countries: ['IN', 'GLOBAL'] },
  { id: 'nykaa',        name: 'Nykaa',           color: '#FC2779', badgeClass: 'store-nykaa',        icon: 'ri-heart-line',          countries: ['IN', 'GLOBAL'] },
  { id: 'snapdeal',     name: 'Snapdeal',        color: '#E40046', badgeClass: 'store-snapdeal',     icon: 'ri-price-tag-3-line',    countries: ['IN', 'GLOBAL'] }
];

const CATEGORIES = [
  { id: 'all',          name: 'All Categories',       name_es: 'Todas las Categorías',    icon: 'ri-apps-2-line' },
  { id: 'new-launch',   name: 'Newly Launched',       name_es: 'Nuevos Lanzamientos',     icon: 'ri-rocket-2-line' },
  { id: 'smartphones',  name: 'Smartphones',           name_es: 'Teléfonos Inteligentes',  icon: 'ri-smartphone-line' },
  { id: 'laptops',      name: 'Laptops & PCs',         name_es: 'Laptops y Computadoras',  icon: 'ri-macbook-line' },
  { id: 'audio',        name: 'Audio & Headphones',    name_es: 'Audio y Auriculares',     icon: 'ri-headphone-line' },
  { id: 'gaming',       name: 'Gaming Consoles',       name_es: 'Consolas y Videojuegos',  icon: 'ri-gamepad-line' },
  { id: 'wearables',    name: 'Smartwatches',          name_es: 'Relojes Inteligentes',    icon: 'ri-time-line' },
  { id: 'cameras',      name: 'Cameras & Drones',      name_es: 'Cámaras y Drones',        icon: 'ri-camera-3-line' },
  { id: 'smarthome',    name: 'Smart Home',            name_es: 'Hogar Inteligente',       icon: 'ri-home-wifi-line' },
  { id: 'personalcare', name: 'Personal Care',         name_es: 'Cuidado Personal',        icon: 'ri-heart-pulse-line' },
  { id: 'fashion',      name: 'Fashion & Apparel',     name_es: 'Moda y Ropa',             icon: 'ri-shirt-line' },
  { id: 'fragrances',   name: 'Perfumes & Scents',     name_es: 'Perfumes y Fragancias',   icon: 'ri-sparkling-line' },
  { id: 'groceries',    name: 'Food & Groceries',      name_es: 'Alimentos y Despensa',    icon: 'ri-restaurant-line' }
];

// Product catalog is served dynamically by /api/search and data/products.json
const PRODUCTS = [];
