// PricePulse i18n & Spanish Localization Engine
const LANGUAGES = {
  en: {
    code: 'en',
    name: 'English',
    flag: '🇺🇸',
    regionName: 'English (US / Global)'
  },
  es: {
    code: 'es',
    name: 'Español',
    flag: '🇪🇸',
    regionName: 'Español (Latinoamérica / España)'
  }
};

const I18N = {
  en: {
    // Nav & Search
    navSearchPlaceholder: "Search iPhone, MacBook, Sony, PlayStation...",
    pitchDeckBtn: "📊 Pitch Deck",
    viewAlerts: "View Tracked Deals & Price Alerts",
    compareSideBySide: "View Side-by-Side Comparison",
    toggleTheme: "Toggle Light / Dark Mode",
    
    // Hero Banner
    tickerText: "Scanning 8 verified stores in real-time · Save up to 36% today",
    heroTitlePrefix: "Never Overpay Online.",
    heroTitleGradient: "Compare Every Store in Seconds.",
    heroSubtitle: "Compare real-time prices across major retailers. Spot all-time low price drops, active discount coupons, and instant stock availability.",
    tabCuratedDeals: "Curated Deals",
    tabLiveScraper: "Live Multi-Store Scraper",
    heroInputPlaceholder: "Paste product link or enter model (e.g. iPhone 16 Pro, Sony XM5, LG OLED...)",
    btnHeroScan: "Compare Stores",
    liveComparisonLabel: "Live comparison:",
    liveScraperHeader: "Live Price Comparison",
    liveScraperBadge: "REAL-TIME",
    liveScraperDesc: "Scrapes major online retailers simultaneously for the lowest verified price",
    btnCompareLivePrices: "Compare Live Prices",

    // Sidebar Filters
    filtersTitle: "Filters",
    resetFilters: "Reset All",
    maxPriceLabel: "Max Price",
    onlineStoresLabel: "Online Stores",
    brandsLabel: "Brands",
    searchBrandsPlaceholder: "Search brands...",
    allBrands: "All",
    newlyLaunchLabel: "Newly Launched",
    newlyLaunchCheckbox: "🚀 Newly Launch Only",
    availabilityLabel: "Availability",
    inStockOnly: "In Stock Only",
    minDiscountLabel: "Min Discount",
    allDealsOption: "All Deals (0%+)",
    discount10Option: "10% or more",
    discount15Option: "15% or more",
    discount20Option: "20% or more",
    discount25Option: "25% or more",
    customerRatingLabel: "Customer Rating",
    allRatings: "All Ratings",
    rating48: "4.8 & Up",
    rating46: "4.6 & Up",
    rating40: "4.0 & Up",
    applyFiltersMobile: "Apply Filters",

    // Main Catalog Toolbar
    showingLabel: "Showing",
    verifiedDealsLabel: "verified deals",
    sortByLabel: "Sort by:",
    sortLowestPrice: "Lowest Price First",
    sortBiggestSavings: "Biggest Savings (%)",
    sortHighestRated: "Top Customer Rating",
    sortHighestPrice: "Highest Price First",
    sortNameAsc: "Alphabetical (A - Z)",

    // Product Cards & Badges
    saveBadge: "Save",
    bestOn: "Best on",
    compareStoresBtn: "Compare Stores",
    allTimeLowBadge: "🔥 All-Time Low",
    newBadge: "🚀 New",
    dealScoreTitle: "Deal Score",
    inStock: "In Stock",
    outOfStock: "Out of Stock",

    // Product Modal
    lowestVerifiedPrice: "LOWEST VERIFIED PRICE",
    modalSavingsText: "Save up to {savings} ({discount}% discount). Available across {count} stores in {country}.",
    storeComparisonMatrix: "Store Comparison Matrix",
    realTimeOfferListings: "Real-time offer listings",
    thStore: "STORE",
    thStockStatus: "STOCK STATUS",
    thShipping: "SHIPPING & DELIVERY",
    thCoupon: "COUPON / PROMO",
    thPrice: "PRICE",
    thAction: "ACTION",
    goToStore: "Go to Store",
    trackPriceBtn: "Track Price",
    priceHistoryTitle: "Price History Trend (Last 6 Months)",
    allTimeLowBtn: "All-Time Low",
    averagePriceBtn: "Average Price",
    specsTitle: "Specifications & Hardware Details",

    // Drawers & Alerts
    sideBySideTray: "Side-by-Side Tray:",
    clearAllBtn: "Clear All",
    compareTrayBtn: "Compare Side-by-Side",
    alertsModalTitle: "Tracked Price Drop Alerts",
    setPriceAlertTitle: "Set Instant Price Alert",
    alertInputPlaceholder: "Enter target price (e.g. {sample})",
    alertEmailPlaceholder: "your.email@example.com",
    btnSubmitAlert: "Set Price Drop Alert",

    // Toasts
    regionSwitchedToast: "Shopping region: {flag} {name}",
    langSwitchedToast: "Language changed to English 🇺🇸"
  },

  es: {
    // Nav & Search
    navSearchPlaceholder: "Buscar iPhone, MacBook, Sony, PlayStation...",
    pitchDeckBtn: "📊 Presentación",
    viewAlerts: "Ver Ofertas Rastreadas y Alertas",
    compareSideBySide: "Comparar Productos Lado a Lado",
    toggleTheme: "Cambiar Modo Claro / Oscuro",
    
    // Hero Banner
    tickerText: "Escaneando tiendas verificadas en tiempo real · Ahorra hasta 36% hoy",
    heroTitlePrefix: "Nunca Pagues de Más Online.",
    heroTitleGradient: "Compara Cada Tienda en Segundos.",
    heroSubtitle: "Compara precios en tiempo real entre las principales tiendas. Detecta caídas a mínimos históricos, cupones de descuento activos y disponibilidad inmediata.",
    tabCuratedDeals: "Ofertas Destacadas",
    tabLiveScraper: "Escáner Multi-Tienda en Vivo",
    heroInputPlaceholder: "Pega el enlace del producto o escribe el modelo (ej. iPhone 16 Pro, Sony XM5, LG OLED...)",
    btnHeroScan: "Comparar Tiendas",
    liveComparisonLabel: "Comparación en vivo:",
    liveScraperHeader: "Comparación de Precios en Vivo",
    liveScraperBadge: "TIEMPO REAL",
    liveScraperDesc: "Rastrea las principales tiendas simultáneamente para encontrar el precio más bajo verificado",
    btnCompareLivePrices: "Comparar Precios en Vivo",

    // Sidebar Filters
    filtersTitle: "Filtros",
    resetFilters: "Restablecer",
    maxPriceLabel: "Precio Máximo",
    onlineStoresLabel: "Tiendas Online",
    brandsLabel: "Marcas",
    searchBrandsPlaceholder: "Buscar marcas...",
    allBrands: "Todas",
    newlyLaunchLabel: "Nuevos Lanzamientos",
    newlyLaunchCheckbox: "🚀 Solo Nuevos Lanzamientos",
    availabilityLabel: "Disponibilidad",
    inStockOnly: "Solo en Existencia",
    minDiscountLabel: "Descuento Mínimo",
    allDealsOption: "Todas las Ofertas (0%+)",
    discount10Option: "10% o más",
    discount15Option: "15% o more",
    discount20Option: "20% o más",
    discount25Option: "25% o más",
    customerRatingLabel: "Calificación",
    allRatings: "Todas las Calificaciones",
    rating48: "4.8 o más",
    rating46: "4.6 o más",
    rating40: "4.0 o más",
    applyFiltersMobile: "Aplicar Filtros",

    // Main Catalog Toolbar
    showingLabel: "Mostrando",
    verifiedDealsLabel: "ofertas verificadas",
    sortByLabel: "Ordenar por:",
    sortLowestPrice: "Menor Precio Primero",
    sortBiggestSavings: "Mayor Ahorro (%)",
    sortHighestRated: "Mejor Calificación",
    sortHighestPrice: "Mayor Precio Primero",
    sortNameAsc: "Alfabético (A - Z)",

    // Product Cards & Badges
    saveBadge: "Ahorra",
    bestOn: "Mejor en",
    compareStoresBtn: "Comparar Tiendas",
    allTimeLowBadge: "🔥 Mínimo Histórico",
    newBadge: "🚀 Nuevo",
    dealScoreTitle: "Puntaje de Oferta",
    inStock: "En Existencia",
    outOfStock: "Agotado",

    // Product Modal
    lowestVerifiedPrice: "PRECIO MÁS BAJO VERIFICADO",
    modalSavingsText: "Ahorra hasta {savings} ({discount}% de descuento). Disponible en {count} tiendas en {country}.",
    storeComparisonMatrix: "Matriz de Comparación de Tiendas",
    realTimeOfferListings: "Listado de ofertas en tiempo real",
    thStore: "TIENDA",
    thStockStatus: "ESTADO",
    thShipping: "ENVÍO Y ENTREGA",
    thCoupon: "CUPÓN / PROMO",
    thPrice: "PRECIO",
    thAction: "ACCIÓN",
    goToStore: "Ir a la Tienda",
    trackPriceBtn: "Rastrear Precio",
    priceHistoryTitle: "Tendencia de Precios (Últimos 6 Meses)",
    allTimeLowBtn: "Mínimo Histórico",
    averagePriceBtn: "Precio Promedio",
    specsTitle: "Especificaciones y Detalles de Hardware",

    // Drawers & Alerts
    sideBySideTray: "Bandeja de Comparación:",
    clearAllBtn: "Limpiar Todo",
    compareTrayBtn: "Comparar Lado a Lado",
    alertsModalTitle: "Alertas de Caídas de Precio",
    setPriceAlertTitle: "Activar Alerta de Precio",
    alertInputPlaceholder: "Ingresa el precio deseado (ej. {sample})",
    alertEmailPlaceholder: "tu.correo@ejemplo.com",
    btnSubmitAlert: "Activar Alerta de Precio",

    // Toasts
    regionSwitchedToast: "Región de compras: {flag} {name}",
    langSwitchedToast: "Idioma cambiado a Español 🇪🇸"
  }
};
