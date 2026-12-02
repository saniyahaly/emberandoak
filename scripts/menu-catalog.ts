type Dish = {
  name: string;
  slug: string;
  price: number;
  minutes: number;
  description: string;
  featured?: boolean;
  vegetarian?: boolean;
};

export const menuCatalog: { category: string; dishes: Dish[] }[] = [
  { category: "Starters", dishes: [
    { name: "Chicken Samosa", slug: "chicken-samosa", price: 350, minutes: 10, description: "Golden pastry folds around shredded chicken seasoned with cumin and green chili, with mint chutney to cut through the crisp, savory filling." },
    { name: "Masala Fries", slug: "masala-fries", price: 450, minutes: 10, vegetarian: true, description: "Crisp potato fries tossed with tangy masala, chili and a squeeze of lime, finished with fresh coriander for a bright bite." },
    { name: "Chicken Pakora", slug: "chicken-pakora", price: 650, minutes: 15, description: "Bite-sized chicken pieces fried in a craggy gram flour batter with coriander and warming spices, served with cool mint chutney." },
  ] },
  { category: "Main Courses", dishes: [
    { name: "Chicken Karahi", slug: "chicken-karahi", price: 1650, minutes: 30, featured: true, description: "Chicken simmered in a thick tomato masala with fresh ginger and green chilies, finished with coriander for a bright, fragrant kick." },
    { name: "Chicken Biryani", slug: "chicken-biryani", price: 750, minutes: 20, featured: true, description: "Fragrant basmati rice layered with spiced chicken and caramelized onions, steamed together so the grains take on the warmth of the masala." },
    { name: "Mutton Karahi", slug: "mutton-karahi", price: 2850, minutes: 40, description: "Bone-in mutton cooked down with tomatoes, green chilies and ginger until the masala clings to the meat, then finished with coriander." },
    { name: "Chicken Handi", slug: "chicken-handi", price: 1850, minutes: 30, description: "Boneless chicken simmered in a smooth tomato and cream masala with gently toasted spices, served in a traditional clay handi." },
    { name: "Daal Makhani", slug: "daal-makhani", price: 650, minutes: 20, vegetarian: true, description: "Whole black lentils and kidney beans slow-cooked with tomatoes and spices, folded through with butter and cream for a rich, silky finish." },
  ] },
  { category: "BBQ & Grills", dishes: [
    { name: "Seekh Kebab", slug: "seekh-kebab", price: 850, minutes: 20, featured: true, description: "Seasoned minced meat shaped around flat skewers and grilled over charcoal, with smoky edges, tender centers and a squeeze of lime." },
    { name: "Chicken Tikka", slug: "chicken-tikka", price: 950, minutes: 25, featured: true, description: "Bone-in chicken marinated with yogurt, chili and aromatic spices, then grilled until lightly charred and served with lime and mint raita." },
    { name: "Malai Boti", slug: "malai-boti", price: 1150, minutes: 25, description: "Tender boneless chicken marinated in cream, yogurt and mild spices, skewered and grilled over charcoal for a soft, gently smoky finish." },
    { name: "Mixed Grill Platter", slug: "mixed-grill-platter", price: 2950, minutes: 35, description: "Seekh kebabs, chicken tikka and creamy malai boti share one charcoal-grilled platter, with sliced onions and citrus to brighten each bite." },
  ] },
  { category: "Desserts", dishes: [
    { name: "Gulab Jamun", slug: "gulab-jamun", price: 350, minutes: 10, featured: true, vegetarian: true, description: "Soft golden milk dumplings soaked in fragrant sugar syrup, served warm with a scattering of pistachio for a delicate nutty finish." },
    { name: "Kheer", slug: "kheer", price: 450, minutes: 10, vegetarian: true, description: "Basmati rice slowly simmered in milk until creamy, scented with cardamom and topped with slivers of almonds and pistachios." },
    { name: "Shahi Tukra", slug: "shahi-tukra", price: 550, minutes: 15, vegetarian: true, description: "Golden fried bread softened with saffron-scented reduced milk, finished with pistachios for a crisp edge around its rich, custardy center." },
  ] },
  { category: "Beverages", dishes: [
    { name: "Mint Margarita", slug: "mint-margarita", price: 450, minutes: 5, vegetarian: true, description: "An alcohol-free cooler of fresh mint, lime and sparkling water poured over crushed ice, with a lively citrus finish." },
    { name: "Sweet Lassi", slug: "sweet-lassi", price: 350, minutes: 5, vegetarian: true, description: "Chilled yogurt blended with sugar until smooth and frothy, with a gentle tang that makes it especially welcome alongside spiced dishes." },
    { name: "Kashmiri Chai", slug: "kashmiri-chai", price: 300, minutes: 10, vegetarian: true, description: "Pink Kashmiri tea warmed with milk and cardamom, served with a sprinkle of pistachio and the tea’s characteristic gentle savory note." },
  ] },
];
