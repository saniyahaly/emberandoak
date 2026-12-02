# Menu photographs

Start the app with `npm run dev`. Sign in as an administrator and open
`http://localhost:3000/admin/menu/items`. In Create Menu Item or Edit, open
**Choose a local photograph**, select a thumbnail, and check the preview.
Save the dish to write that path to its existing image field. Clearing the
field and saving removes the assigned photograph. You can also enter a
public HTTPS image URL.

Open `http://localhost:3000/menu` to see the customer menu. Its dishes come from
active categories in Neon and include both available and sold-out items.

To add photographs, convert images you have permission to use to WebP and
place them in `public/images/menu/` with lowercase, hyphenated names, such as
`grilled-salmon.webp`. Add any required credits to the menu's **Photograph
credits** section. Include the files in the project and redeploy to make them
available in production. The picker lists deployed files. Assigning a file
to a dish requires saving that dish.

## Editorial dish images

The following image files are built-in ImageGen outputs converted to local WebP assets. They are illustrative renderings of dish presentation, served from the app.

Shared prompt direction: photorealistic natural editorial food imagery for a premium Pakistani restaurant, landscape 3:2, warm directional window light, deep charcoal and walnut, copper and forest accents, crisp natural textures, realistic portions, balanced framing, and no text or logos.

| Local file in `public/images/menu/` | Scene prompt |
| --- | --- |
| `seekh-kebab-editorial.webp` | Three hand-minced seekh kebabs on flat metal skewers over charcoal, with subtle smoke, natural char, lime and cilantro. |
| `chicken-biryani-editorial.webp` | Bone-in Pakistani chicken biryani with saffron and white basmati rice, caramelized onions and a bowl of raita. |
| `chicken-karahi-editorial.webp` | Chicken in a black two-handled karahi with thick tomato masala, julienned ginger, green chili and cilantro. |
| `chicken-tikka-editorial.webp` | Charred bone-in chicken tikka on charcoal stoneware with mint raita and lime. |
| `gulab-jamun-editorial.webp` | Three syrup-soaked gulab jamun with pistachio slivers on dark ceramic. |
| `chicken-samosa-editorial.webp` | Triangular golden fried chicken samosas, one cut open with shredded spiced chicken, mint chutney. |
| `masala-fries-editorial.webp` | Crisp French fries tossed with tangy Pakistani masala and fresh coriander. |
| `chicken-pakora-editorial.webp` | Coarse craggy golden gram-flour battered chicken pakoras with mint chutney. |
| `mutton-karahi-editorial.webp` | Pakistani bone-in mutton karahi, thick tomato and ginger reduction, green chilies, two-handled black iron vessel. |
| `chicken-handi-editorial.webp` | Boneless chicken in creamy tomato masala presented in a dark clay handi, fresh cilantro and a subtle cream swirl. |
| `daal-makhani-editorial.webp` | Dark slow-cooked whole black lentils and occasional kidney beans, butter and light cream swirl in a dark ceramic bowl. |
| `malai-boti-editorial.webp` | Cream-marinated boneless chicken skewers, pale golden and lightly charred, with lime and mint. |
| `mixed-grill-platter-editorial.webp` | One generous platter of assorted seekh kebabs, charred red chicken tikka and pale malai boti, with onions and lemon. |
| `kheer-editorial.webp` | Creamy basmati rice pudding in small dark ceramic bowl, pistachio and almond slivers. |
| `shahi-tukra-editorial.webp` | Triangular pieces of golden fried bread soaked in creamy saffron rabri, sliced pistachios, texture of bread visible. |
| `mint-margarita-editorial.webp` | Nonalcoholic sparkling mint and lime cooler, pale green, crushed ice and fresh mint in tall simple glass. |
| `sweet-lassi-editorial.webp` | Traditional smooth white sweet yogurt lassi in simple tall glass with natural foamy top. |
| `kashmiri-chai-editorial.webp` | Warm pink Kashmiri milk tea in a dark ceramic cup with pistachio slivers and subtle steam. |

All 18 editorial assets are locally hosted WebPs from the built-in OpenAI ImageGen tool. The new 13 assets were encoded at 1152 × 768 for the menu’s 4:3 presentation. The original five photographs remain selectable in administration. Chicken Karahi keeps its saved original path and uses the matching editorial variant on the public menu. The 17 new dishes are assigned their editorial paths directly.

## Original bundled photographs

The files were resized where needed and converted to WebP. The converted
seekh kebab photograph is distributed under CC BY-SA 4.0.

| File | Source and author | Licence |
| --- | --- | --- |
| `chicken-karahi.webp` | [Chicken Karahi — Miansari66](https://commons.wikimedia.org/wiki/File:Chicken_Karahi.JPG) | Public domain |
| `chicken-biryani.webp` | [Chicken Biriyani — blackmoon](https://commons.wikimedia.org/wiki/File:Chicken_Biriyani.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `seekh-kebab.webp` | [Indian Chicken Seekh Kebab — Ishitadsa](https://commons.wikimedia.org/wiki/File:Indian_Chicken_Seekh_Kebab.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `chicken-tikka.webp` | [Chicken Tikka with Mint Raita and Salad — Miansari66](https://commons.wikimedia.org/wiki/File:Chicken_Tikka_with_Mint_Raita_and_Salad.JPG) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `gulab-jamun.webp` | [Gulab Jaman — Miansari66](https://commons.wikimedia.org/wiki/File:Gulab_Jaman.JPG) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
