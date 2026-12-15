-- PAPT K-12 standards (Learning Commons Knowledge Graph, CC BY 4.0; state data via 1EdTech CASE Network)
CREATE TABLE IF NOT EXISTS k12_standards (
  id TEXT PRIMARY KEY,                 -- CASE identifier
  code TEXT COLLATE NOCASE,            -- statementCode, e.g. MA.7.AR.2.2 / 7.RP.A.1 / MS-LS1-6
  framework TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  subject TEXT NOT NULL,               -- math|ela|science|social_studies|computer_science|...
  grade_min INTEGER, grade_max INTEGER,
  description TEXT,
  parent_id TEXT,
  statement_type TEXT,
  is_target INTEGER NOT NULL DEFAULT 0 -- 1 = a skill a student learns (what FSRS tracks), 0 = a grouping
);
CREATE INDEX IF NOT EXISTS idx_std_code ON k12_standards(code);
CREATE INDEX IF NOT EXISTS idx_std_grade ON k12_standards(jurisdiction, subject, grade_min, grade_max);
INSERT OR REPLACE INTO k12_standards(id,code,framework,jurisdiction,subject,grade_min,grade_max,description,parent_id,statement_type,is_target) VALUES
('fl-strand','MA.7.AR','Florida B.E.S.T. Standards: Mathematics','Florida','math',7,7,'Algebraic Reasoning','fw-fl','structural element',0),
('fl-1','MA.7.AR.2.2','Florida B.E.S.T. Standards: Mathematics','Florida','math',7,7,'Write and solve two-step equations.','fl-strand','instructional target',1),
('fl-k','MA.K.NSO.1.1','Florida B.E.S.T. Standards: Mathematics','Florida','math',0,0,'Count to 100.','fw-fl','instructional target',1),
('cc-1','HSA-REI.B.3','Common Core State Standards for Mathematics','Multi-State','math',9,12,'Solve linear equations in one variable.','fw-ccss','instructional target',1);
