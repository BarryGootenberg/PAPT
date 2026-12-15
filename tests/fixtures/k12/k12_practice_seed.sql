-- PAPT practice items. ScienceQA: CC BY-NC-SA 4.0 (Lu et al., 2022; questions from IXL). GSM8K: MIT (OpenAI).
CREATE TABLE IF NOT EXISTS k12_practice (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL,                -- scienceqa | gsm8k
  grade INTEGER,                       -- exact grade when the source has it (ScienceQA)
  grade_min INTEGER, grade_max INTEGER,
  grade_band TEXT NOT NULL,            -- K-5 | 6-8 | 9-12
  subject TEXT NOT NULL,               -- science | social_studies | ela | math
  topic TEXT, category TEXT, skill TEXT,
  question TEXT NOT NULL,
  choices TEXT,                        -- JSON array for multiple choice
  answer_index INTEGER,
  answer TEXT,
  hint TEXT,
  solution TEXT,
  license TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_practice_band ON k12_practice(grade_band, subject, topic);
CREATE INDEX IF NOT EXISTS idx_practice_grade ON k12_practice(grade, subject);
INSERT OR REPLACE INTO k12_practice(id,source,grade,grade_min,grade_max,grade_band,subject,topic,category,skill,question,choices,answer_index,answer,hint,solution,license) VALUES
(1,'scienceqa',4,4,4,'K-5','science','physics','States of matter','Identify solids, liquids, and gases','Which is a gas?','["steam", "ice"]',0,'steam',NULL,'Steam is a gas.','CC BY-NC-SA 4.0 (ScienceQA, Lu et al. 2022)'),
(2,'scienceqa',2,2,2,'K-5','ela','grammar','Nouns','Identify nouns','Which word is a noun?','["run", "dog"]',1,'dog',NULL,'Dog is a noun.','CC BY-NC-SA 4.0 (ScienceQA, Lu et al. 2022)'),
(3,'scienceqa',7,7,7,'6-8','science','physics','States of matter','Identify solids, liquids, and gases','Which is a solid?','["ice", "water"]',0,'ice','Think of shape.','Ice keeps its shape.','CC BY-NC-SA 4.0 (ScienceQA, Lu et al. 2022)'),
(4,'gsm8k',NULL,3,5,'K-5','math','multi-step arithmetic','word problem',NULL,'Tom has 3 apples and buys 4 more. How many apples does he have?',NULL,NULL,'7',NULL,'He has 3+4=7 apples.','MIT (GSM8K, OpenAI)'),
(5,'gsm8k',NULL,6,8,'6-8','math','percent','word problem',NULL,'A shirt costs $40 and is 25% off. Sales tax is 7%. What is the final price?',NULL,NULL,'32.1',NULL,'Discount is 40*0.25=10.
Price 40-10=30.
Tax 30*0.07=2.1.
Total 32.1','MIT (GSM8K, OpenAI)');
