-- PAPT encyclopedia index (Wikipedia, CC BY-SA 4.0). Full text lives in R2 at r2_key.
CREATE TABLE IF NOT EXISTS encyclopedia_articles (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,            -- 'simple' (7th-grade reading) | 'en' (curriculum deep dive)
  wiki_id TEXT NOT NULL,
  title TEXT NOT NULL COLLATE NOCASE,
  subject TEXT NOT NULL,           -- math|science|us_history|world_history|civics|computer_science|general
  url TEXT NOT NULL,
  summary TEXT NOT NULL,
  r2_key TEXT NOT NULL,            -- bundle object in R2
  r2_offset INTEGER NOT NULL,      -- byte offset of this article's JSON line inside the bundle
  r2_length INTEGER NOT NULL,      -- byte length of that line (no newline)
  word_count INTEGER,
  chunk_count INTEGER,
  grade_level REAL
);
CREATE INDEX IF NOT EXISTS idx_enc_title ON encyclopedia_articles(title COLLATE NOCASE, source);
CREATE VIRTUAL TABLE IF NOT EXISTS encyclopedia_fts USING fts5(
  title, summary, subject UNINDEXED,
  content='encyclopedia_articles', content_rowid='id',
  tokenize='porter unicode61 remove_diacritics 2'
);
INSERT OR REPLACE INTO encyclopedia_articles(id,source,wiki_id,title,subject,url,summary,r2_key,r2_offset,r2_length,word_count,chunk_count,grade_level) VALUES
(1,'simple','1','Photosynthesis','science','https://simple.wikipedia.org/wiki/Photosynthesis','Photosynthesis is the process plants use to make food from light. Plants use chlorophyll in each cell.','bundles/simple/00001.jsonl',0,1066,50,1,5.8),
(2,'simple','2','Black hole','science','https://simple.wikipedia.org/wiki/Black_hole','A black hole is a place in space where gravity is so strong that not even light can escape. Scientists in astronomy and physics study black holes. A star can collapse into one. A black hole is a place in space where gravity is so strong that not even light can escape. Scientists in astronomy and physics study black holes. A star can collapse into one. A black hole is a place in space where gravity is so strong that not even light can escape.','bundles/simple/00001.jsonl',1067,2888,198,1,5.5),
(3,'simple','3','United States Bill of Rights','civics','https://simple.wikipedia.org/wiki/Bill_of_Rights','The Bill of Rights is the first ten amendments to the Constitution of the United States. It protects rights like freedom of speech. Congress passed it and the government must follow it. The Bill of Rights is the first ten amendments to the Constitution of the United States. It protects rights like freedom of speech. Congress passed it and the government must follow it. The Bill of Rights is the first ten amendments to the Constitution of the United States.','bundles/simple/00001.jsonl',3956,3050,192,1,5.9),
(4,'en','10','Pythagorean theorem','math','https://en.wikipedia.org/wiki/Pythagorean_theorem','The Pythagorean theorem is a fundamental relation in Euclidean geometry between the three sides of a right triangle. It states that the area of the square whose side is the hypotenuse is equal to the sum of the areas of the squares on the other two sides. This theorem can be written as an equation. The Pythagorean theorem is a fundamental relation in Euclidean geometry between the three sides of a right triangle.','bundles/en/00001.jsonl',0,19401,1650,5,9.8);
INSERT INTO encyclopedia_fts(rowid,title,summary,subject) VALUES
(1,'Photosynthesis','Photosynthesis is the process plants use to make food from light. Plants use chlorophyll in each cell.','science'),
(2,'Black hole','A black hole is a place in space where gravity is so strong that not even light can escape. Scientists in astronomy and physics study black holes. A star can collapse into one. A black hole is a place in space where gravity is so strong that not even light can escape. Scientists in astronomy and physics study black holes. A star can collapse into one. A black hole is a place in space where gravity is so strong that not even light can escape.','science'),
(3,'United States Bill of Rights','The Bill of Rights is the first ten amendments to the Constitution of the United States. It protects rights like freedom of speech. Congress passed it and the government must follow it. The Bill of Rights is the first ten amendments to the Constitution of the United States. It protects rights like freedom of speech. Congress passed it and the government must follow it. The Bill of Rights is the first ten amendments to the Constitution of the United States.','civics'),
(4,'Pythagorean theorem','The Pythagorean theorem is a fundamental relation in Euclidean geometry between the three sides of a right triangle. It states that the area of the square whose side is the hypotenuse is equal to the sum of the areas of the squares on the other two sides. This theorem can be written as an equation. The Pythagorean theorem is a fundamental relation in Euclidean geometry between the three sides of a right triangle.','math');
