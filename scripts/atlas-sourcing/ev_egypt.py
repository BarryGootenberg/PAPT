import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from mk import *
HER = dict(author='Herodotus, translated by G. C. Macaulay', date_display='written about 430 BCE (translation 1890)',
           source_name='The History of Herodotus, Volume 1, Book II (Project Gutenberg eBook #2707)', source_url='https://www.gutenberg.org/ebooks/2707',
           context_label='Herodotus visited Egypt about 2,000 years after the Great Pyramid was built and wrote down what guides told him. Not all of it is accurate.')
save(dict(id='egypt-pyramids', title='The Great Pyramids of Giza', category='wonders', era='ancient', start_year=-2600, end_year=-2500,
 date_display='about 2600 – 2500 BCE', coords=dict(lat=29.979, lng=31.134), region='Africa',
 overview=simple('Egyptian pyramids', [
  "The Pyramids of Egypt are among the largest structures ever built and are one of the most important examples of Ancient Egyptian civilisation. Most were built during the Old and Middle Kingdom periods.",
  "The pyramid were mostly made of limestone. The top layers were casing blocks of especially good white limestone laid on top of the main blocks. Each casing block was then trimmed so that the outer surface of the pyramid would be smooth and white. Some capstones were covered with metal leaf.",
  "The casing blocks from the Great Pyramid of Giza were all removed in the 14th and 15th centuries A.D. and used to build the city of Cairo. Some casing blocks still remain on the top of the pyramid next to Khufu's (belonging to Khafra).",
  "The ancient Egyptians built pyramids as tombs for the pharaohs and their queens. The pharaohs were buried in pyramids of different sizes from before the beginning of the Old Kingdom to the end of the Middle Kingdom.",
  "Three small pyramids were built on the eastern side of the great pyramid. These pyramids were built for Khufu's queens.",
  "A small satellite pyramid was built near the queens' pyramids. Some experts believe that this may have been built as a symbolic tomb for Khufu's ka (spirit).",
  "Surrounding the pyramid there are several hundred mastaba tombs of nobles. The nobles wanted to be buried close to their pharaoh so that they would stay close to him in the next life.",
  "There are about eighty pyramids known today from ancient Egypt. The three largest and best-preserved of these were built at Giza in the Old Kingdom. The best-known of these pyramids was built for the pharaoh Khufu. It is known as the 'Great Pyramid'."],
  'The table of construction dates and the list of outside websites were left out.'),
 must_know=[
  "The ancient Egyptians built pyramids as tombs for their kings, the pharaohs, and for their queens.",
  "About eighty pyramids are known in Egypt. The three largest and best-preserved stand at Giza.",
  "The Great Pyramid was built for the pharaoh Khufu.",
  "The pyramids were built mostly of limestone, covered with smooth white limestone casing blocks.",
  "Most of the casing blocks of the Great Pyramid were later removed and used to build the city of Cairo.",
  "It took a huge number of workers: the Greek writer Herodotus was told 100,000 men worked in shifts of three months, and the pyramid itself took twenty years.",
  "Nobles were buried in tombs around the pyramid so they would stay close to their pharaoh in the next life."],
 primary_sources=[
  dict(id='ps1', type='document', title='Who did the work — Herodotus, Book II', excerpt="So some were appointed to draw stones from the stone-quarries in the Arabian mountains to the Nile, and others he ordered to receive the stones after they had been carried over the river in boats, and to draw them to those which are called the Libyan mountains; and they worked by a hundred thousand men at a time, for each three months continually.", covers=['mk6'], **HER),
  dict(id='ps2', type='document', title='How big it is — Herodotus, Book II', excerpt="For the making of the pyramid itself there passed a period of twenty years; and the pyramid is square, each side measuring eight hundred feet, and the height of it is the same. It is built of stone smoothed and fitted together in the most perfect manner, not one of the stones being less than thirty feet in length.", covers=['mk6'], **HER),
  dict(id='ps3', type='inscription', title='Food for the workers — Herodotus, Book II', excerpt="On the pyramid it is declared in Egyptian writing how much was spent on radishes and onions and leeks for the workmen, and if I rightly remember that which the interpreter said in reading to me this inscription, a sum of one thousand six hundred talents of silver was spent …", covers=['mk6'], **HER)],
 images=[
  img(1,'map','Giza pyramid complex (map).svg','Map of the Giza pyramids','The three big pyramids of Khufu, Khafre and Menkaure, the small queens\' pyramids, the Sphinx and the tombs of nobles around them.','modern map','MesserWoland, via Wikimedia Commons','CC-BY-SA','3.0',"Tan map with yellow triangle-shaped pyramids, small labels, tomb fields and a compass rose. Nothing else."),
  img(2,'artifact','All Gizah Pyramids.jpg','The pyramids of Giza','All the pyramids of Giza in one view, standing at the edge of the desert near Cairo.','photo, 2006','Photo: Ricardo Liberato, via Wikimedia Commons','CC-BY-SA','2.0',"Color photo of the Giza pyramids in a row on tan desert sand under a blue sky, small pyramids in front. Nothing else."),
  img(3,'map','Spelterini Pyramids.jpg','The pyramids from a balloon, 1904','One of the first photos of the pyramids taken from the air, from a balloon about 600 meters up.','1904','Eduard Spelterini, via Wikimedia Commons','PD','',"Black-and-white aerial photo looking down on desert with the three pyramids small in the distance and fields at the edge. Nothing else."),
  img(4,'artifact','KhufuPyramidCasingStone-BritishMuseum-August19-08.jpg','A casing stone from the Great Pyramid','One of the smooth white limestone blocks that once covered the outside of the Great Pyramid.','about 2570 BCE','Photo: CaptMondo, via Wikimedia Commons','CC-BY','2.5',"Color photo of a large rough tan stone block on display in a museum, smooth sloped face on one side. Nothing else.",'British Museum','London'),
  img(5,'artifact','Ivory statuette of Khufu from Abydos, 2551-2528 BCE; Egyptian Museum, Cairo (1).jpg','Statue of the pharaoh Khufu','This tiny ivory figure, only about 7.5 cm tall, is the only complete statue of Khufu ever found.','about 2550 BCE','Photo: Richard Mortel, via Wikimedia Commons','CC-BY','2.0',"Color photo of a small carved ivory figure of a seated king wearing a crown, on a clear stand against a blue cloth. Nothing else.",'Egyptian Museum','Cairo','JE 36143'),
  img(6,'artifact','Great Pyramid (Pyramid of Cheops Khufu), Giza, GG, EGY (40936215363).jpg','The giant stone blocks','Up close, the Great Pyramid is made of thousands of huge limestone blocks set in steps.','photo, 2019','Photo: Warren LeMay, via Wikimedia Commons','CC0','',"Color photo looking up a pyramid side made of rows of tan stone blocks under a blue sky. Nothing else.")],
 quiz=[
  Q('Why did the ancient Egyptians build pyramids?',['As tombs for pharaohs and their queens','As palaces to live in','To store grain','As lighthouses for ships'],0,'The pyramids were tombs for the pharaohs and their queens.','overview','mk1'),
  Q('Which pharaoh was the Great Pyramid built for?',['Ramses','Tutankhamun','Khufu','Cleopatra'],2,'The best-known pyramid was built for the pharaoh Khufu and is called the Great Pyramid.','overview','mk3'),
  Q('What happened to most of the smooth white casing blocks of the Great Pyramid?',['They melted in the sun','They were taken away to build the city of Cairo','They were painted gold','They are all still there'],1,'In the 1300s and 1400s the casing blocks were removed and used to build Cairo.','overview','mk5'),
  Q('According to Herodotus, how many men worked on the pyramid at a time?',['1,000','10,000','50','100,000'],3,'Herodotus was told they "worked by a hundred thousand men at a time, for each three months."','ps1','mk6'),
  Q('Why were nobles buried in tombs around the pyramid?',['To stay close to their pharaoh in the next life','Because there was no other land','To guard the treasure','Because it was cheaper'],0,'The nobles wanted to stay close to their pharaoh in the next life.','overview','mk7')],
 coverage=dict(mk1=['overview:p3'], mk2=['overview:p7'], mk3=['overview:p7'], mk4=['overview:p1'], mk5=['overview:p2'], mk6=['ps1','ps2'], mk7=['overview:p6'])))
