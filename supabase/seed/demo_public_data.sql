-- =====================================================================
-- OPTIONAL demo data for testing: officials, announcements and chatbot answers.
-- Same placeholder records the app shows in demo mode (frontend/src/data/mockData.ts).
--
-- Run in Supabase → SQL Editor when you want something to look at while testing.
-- Before the barangay goes live, remove it with the lines at the bottom
-- and enter the real officials and announcements from the admin screens.
--
-- Safe to run twice: it skips rows that are already there.
-- =====================================================================


-- Officials (placeholder names)

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Eduardo M. Reyes', 'Barangay Captain', 'Executive / Presiding Officer', 'captain.reyes@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Eduardo M. Reyes');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Maria T. Santos', 'Barangay Kagawad', 'Committee on Health and Sanitation', 'kagawad.santos@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Maria T. Santos');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Jose P. Villanueva', 'Barangay Kagawad', 'Committee on Peace and Order', 'kagawad.villanueva@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Jose P. Villanueva');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Analyn B. Garcia', 'Barangay Kagawad', 'Committee on Education', 'kagawad.garcia@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Analyn B. Garcia');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Ricardo S. Lim', 'Barangay Kagawad', 'Committee on Public Works', 'kagawad.lim@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Ricardo S. Lim');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Elena F. Cruz', 'Barangay Kagawad', 'Committee on Women and Family', 'kagawad.cruz@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Elena F. Cruz');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Mark L. Bautista', 'Barangay Kagawad', 'Committee on Sports and Youth', 'kagawad.bautista@barangay4a.gov.ph', 'On Leave (Absent)'
where not exists (select 1 from public.officials where name = 'Hon. Mark L. Bautista');

insert into public.officials (name, position, committee, contact_details, status)
select 'Hon. Patricia D. Mendoza', 'SK Chairperson', 'Sangguniang Kabataan', 'sk.mendoza@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Hon. Patricia D. Mendoza');

insert into public.officials (name, position, committee, contact_details, status)
select 'Juan Carlos T. Ramos', 'Barangay Secretary', 'Records and Administration', 'secretary.ramos@barangay4a.gov.ph', 'Active (Incumbent)'
where not exists (select 1 from public.officials where name = 'Juan Carlos T. Ramos');


-- Announcements

insert into public.announcements (title, category, content, date, author, is_urgent, target_purok)
select 'Bantay Bagyo: Weather Advisory & Flood Gate Status', 'Advisory', 'PAGASA has hoisted Tropical Cyclone Wind Signal No. 1 over Metro Manila. The Barangay Disaster Risk Reduction and Management Council (BDRRMC) is on Blue Alert. Pumping stations on Riverside are 100% operational. Emergency hotline: (02) 8642-1111.', '2026-09-09', 'Barangay Disaster Risk Reduction Committee', true, 'All Puroks (Special focus: Purok 2 Riverside)'
where not exists (select 1 from public.announcements where title = 'Bantay Bagyo: Weather Advisory & Flood Gate Status');

insert into public.announcements (title, category, content, date, author, is_urgent, target_purok)
select 'Free Pneumococcal & Flu Vaccination for Senior Citizens', 'Health', 'All registered Senior Citizens (60 years old and above) in the barangay are invited to the Barangay Health Center this coming Friday, 8:00 AM to 3:00 PM. Please bring your Senior Citizen ID and immunization booklet.', '2026-09-08', 'Barangay Health Center', false, 'All Puroks'
where not exists (select 1 from public.announcements where title = 'Free Pneumococcal & Flu Vaccination for Senior Citizens');

insert into public.announcements (title, category, content, date, author, is_urgent, target_purok)
select 'Tapat Ko, Linis Ko: Community Anti-Dengue Clean-up Drive', 'Event', 'Join our weekly 4-o’clock habit clean-up drive this Saturday across all puroks. Let us eliminate stagnant water breeding sites for Aedes mosquitoes. Clean & Green volunteers will distribute free larvicide packets.', '2026-09-06', 'Committee on Health & Sanitation', false, 'All Puroks'
where not exists (select 1 from public.announcements where title = 'Tapat Ko, Linis Ko: Community Anti-Dengue Clean-up Drive');


-- Chatbot answers

insert into public.knowledge_base (category, question, answer, keywords, last_updated)
select 'Clearance', 'What are the requirements for Barangay Clearance?', 'To get a Barangay Clearance, prepare: 1) Valid Government ID or Student ID with your address in the barangay, 2) Community Tax Certificate (Cedula) for the current year, and 3) 1x1 or 2x2 ID picture. Fee is ₱50.00 for employment, ₱100.00 for business, or 100% FREE for First-Time Jobseekers under Republic Act 11261.', array['clearance', 'trabaho', 'cedula', 'requirements', 'fee']::text[], '2026-09-01'
where not exists (select 1 from public.knowledge_base where question = 'What are the requirements for Barangay Clearance?');

insert into public.knowledge_base (category, question, answer, keywords, last_updated)
select 'Residency', 'How do I prove residency if my billing is under my landlord’s name?', 'If the electric/water bill is under your landlord or building owner, you may submit a notarized Lease Contract or an official Certification of Tenancy from your Homeowners Association (HOA) or Purok Leader confirming you have lived in the barangay for at least 6 months.', array['residency', 'landlord', 'rent', 'billing', 'tirahan']::text[], '2026-09-01'
where not exists (select 1 from public.knowledge_base where question = 'How do I prove residency if my billing is under my landlord’s name?');

insert into public.knowledge_base (category, question, answer, keywords, last_updated)
select 'Indigency', 'Is there any fee for Certificate of Indigency?', 'No. The Certificate of Indigency is completely FREE OF CHARGE (₱0.00). It is strictly non-taxable and free for low-income residents seeking medical, educational, burial, or legal aid through DSWD, Malasakit Centers, or PAO.', array['indigent', 'indigency', 'libre', 'free', 'tulong', 'dswd']::text[], '2026-09-01'
where not exists (select 1 from public.knowledge_base where question = 'Is there any fee for Certificate of Indigency?');

insert into public.knowledge_base (category, question, answer, keywords, last_updated)
select 'Office Hours', 'What are the operating hours of the barangay hall?', 'Barangay Hall is open Monday to Friday from 8:00 AM to 5:00 PM. Cut-off for on-site queue ticketing is 4:30 PM. For 24/7 emergencies, disaster response, and Tanod dispatch, our hotline is (02) 8642-1111.', array['hours', 'oras', 'bukas', 'schedule', 'weekend', 'hotline']::text[], '2026-09-01'
where not exists (select 1 from public.knowledge_base where question = 'What are the operating hours of the barangay hall?');

insert into public.knowledge_base (category, question, answer, keywords, last_updated)
select 'Disputes & Blotter', 'How do I file a neighbor complaint or request Lupon mediation?', 'You can submit an incident or complaint directly via the eKapitan Complaints & Reports module, or visit the Lupon Tagapamayapa desk at the Barangay Hall. Mediation hearings with the Pangkat are conducted every Monday, Wednesday, and Friday from 1:00 PM to 4:00 PM.', array['reklamo', 'complaint', 'lupon', 'blotter', 'away', 'ingay']::text[], '2026-09-01'
where not exists (select 1 from public.knowledge_base where question = 'How do I file a neighbor complaint or request Lupon mediation?');


-- ---------------------------------------------------------------------
-- TO REMOVE this demo data later, run these three lines (they only delete
-- the demo rows above, not anything staff added):
-- ---------------------------------------------------------------------
-- delete from public.officials where name in (
--   'Hon. Eduardo M. Reyes',
--   'Hon. Maria T. Santos',
--   'Hon. Jose P. Villanueva',
--   'Hon. Analyn B. Garcia',
--   'Hon. Ricardo S. Lim',
--   'Hon. Elena F. Cruz',
--   'Hon. Mark L. Bautista',
--   'Hon. Patricia D. Mendoza',
--   'Juan Carlos T. Ramos');
-- delete from public.announcements where title in (
--   'Bantay Bagyo: Weather Advisory & Flood Gate Status',
--   'Free Pneumococcal & Flu Vaccination for Senior Citizens',
--   'Tapat Ko, Linis Ko: Community Anti-Dengue Clean-up Drive');
-- delete from public.knowledge_base where question in (
--   'What are the requirements for Barangay Clearance?',
--   'How do I prove residency if my billing is under my landlord’s name?',
--   'Is there any fee for Certificate of Indigency?',
--   'What are the operating hours of the barangay hall?',
--   'How do I file a neighbor complaint or request Lupon mediation?');
