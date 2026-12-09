// Default photos for the website (free to use under the Unsplash License, https://unsplash.com/license).
// They are inspiration only. Replace them with photos of your own events from the Website page in the app.

const u = (id, w = 1600) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const IMG = {
  heroRitual: u('photo-1587271407850-8d438ca9fdf2', 2200),      // couple performing ritual under floral canopy
  heroStage: u('photo-1745573673583-a51f665ae48e', 2200),       // wedding stage with flowers and drapery
  heroCanopy: u('photo-1587271636175-90d58cdad458', 2200),      // couple under floral canopy
  stageFlowers: u('photo-1745573674471-e057af420757'),          // wedding stage decorated with flowers
  stageSofa: u('photo-1762709118823-7fe9c9afa8ff'),             // decorated stage with sofas and flowers
  venueFlowers: u('photo-1745573673043-43a4f3b91466'),          // venue decorated with flowers
  stageEvent: u('photo-1745573672923-6cf4c5979dd2'),            // stage decorated for an event
  stageWedding: u('photo-1745573674206-1d4805fcc427'),          // beautifully decorated wedding stage
  bride: u('photo-1610173827043-9db50e0d8ef9', 1200),           // bride in red with gold jewellery and henna
  canopyCouple: u('photo-1727430256509-0f897d6f4765', 1200),    // couple under a canopy of flowers
  haldi: u('photo-1681717166573-f71589207785', 1200),           // haldi
  haldiGarland: u('photo-1681717075175-19feb7a6f664', 1200),    // yellow sari with garland
  mehendi: u('photo-1771992226177-759e116e72f4', 1200),         // henna with marigold garlands
  henna: u('photo-1621801306185-8c0ccf9c8eb8', 1200),           // henna hands
  sangeet: u('photo-1587012521796-6359d3678f2a', 1200),         // women in red and gold
  marigolds: u('photo-1789971649652-ae5dfeeaa7b4', 1600),       // hanging marigold and jasmine garlands
  thali: u('photo-1742281258189-3b933879867a', 1400),           // Indian meal platter
  thali2: u('photo-1742281257687-092746ad6021', 1200),          // thali with side dishes
  table: u('photo-1511795409834-ef04bbd61622', 1400),           // elegant table with floral centrepiece
  birthday: u('photo-1741969494307-55394e3e4071', 1200),        // birthday decorated with balloons
  babyShower: u('photo-1780586382191-bef9c740798e', 1200),      // white balloon display
  corporate: u('photo-1587825140708-dfaf72ae4b04', 1200),       // speaker on stage, large audience
  reception: u('photo-1772127822525-7eda37383b9f', 1400),       // outdoor reception with draped canopy
  arch: u('photo-1772127822552-ce9ef537bdcf', 1400),            // floral arch and aisle
};
