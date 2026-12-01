# Restaurant data — Owner: Fatima

`restaurants.json` holds 88 real restaurants in 24 cuisines, all within 2 miles of 900 W Taylor St. The first 15 were gathered Nov 9, 2026; 73 more were added Nov 30, 2026 from Google Maps listings.

| Field | Where it came from | Trust |
|---|---|---|
| name, address, lat/lng, rating, reviewCount, hours | Google Maps listing | Real |
| halal | Listed as halal on Zabihah (halal directory), a halal certificate, or the restaurant's own listing: IDOF, Cairo Kebab, Ghareeb Nawaz UIC, Bereket, SALT Burgers + Fries, The Halal Guys, Pita Pita Mediterranean Grill, Chicago Curry House. Everything else is `false` because it could not be confirmed. | Checked |
| vegetarian / vegan | Vegan = clearly vegan dishes on the menu (IDOF, Veggie House, One More Sushi). Vegetarian = has meat-free mains. | Best effort |
| priceMin / priceMax | Google price level + menu prices where found | Approximate |
| menu | First 15 places: 4 real dishes. The 73 new places have no menu items yet (`[]`); the Menu tab links to the full menu instead. Exact prices only where `"menuApprox": false` (IDOF, Veggie House); otherwise approximate, and the app says "Prices are approximate." | See `menuApprox` |
| menuUrl | The restaurant's full menu: its own ordering page (Toast, OpenTable) where one exists, otherwise its menu on MenuPages, DoorDash, Uber Eats, Slice or order.online. Thai Bowl links to its Google Maps listing (Menu tab). | Real links |
| hours | Real hours for every day of the week from Google Maps (Nov 30, 2026): `{ sun: [["11:00","21:00"]], mon: [], ... }`. `[]` = closed that day; a close time earlier than the open time means it closes after midnight. | Real |
| placeId | Google place ID. Used to open the Maps listing and to load the photo live. | Real |
| photo | Loaded live from Google by `placeId` (we're not allowed to store Google photos). See `docs/PHOTOS.md`. | Real |

Before the demo, spot-check a couple of menus and prices. Say in the presentation that menu prices are approximate.
