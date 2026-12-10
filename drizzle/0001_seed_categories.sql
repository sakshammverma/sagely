-- Seed: feed category taxonomy (mirrors src/lib/feed-categories.ts)
INSERT INTO "feed_categories" ("key","label","position") VALUES
  ('business','Startup & Business',0),
  ('design','Design & Creativity',1),
  ('tech','Technology & AI',2),
  ('humor','Humor & Entertainment',3),
  ('inspiration','Inspiration & Growth',4),
  ('lifestyle','Lifestyle & Travel',5),
  ('learning','Learning & Ideas',6),
  ('culture','Music & Culture',7),
  ('food','Food & Cooking',8),
  ('fitness','Sports & Fitness',9),
  ('relatable','Things I Relate To',10),
  ('random','Random Internet Finds',11)
ON CONFLICT ("key") DO UPDATE SET "label" = EXCLUDED."label", "position" = EXCLUDED."position";
