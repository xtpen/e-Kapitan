-- =====================================================================
-- OPTIONAL demo residents for testing and the defense: 306 invented people
-- in 102 households, the same ones the app shows in demo mode.
--
-- Run AFTER migrations 003 and 004, in Supabase → SQL Editor.
-- Safe to run twice: it skips records that are already there.
--
-- Before the barangay goes live, remove them with the lines at the bottom
-- (only these demo records; real ones staff added stay).
-- =====================================================================

-- Households
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2024-0042', 'Purok 2 - Riverside', '#42 Sampaguita St.', '₱25,000 - ₱40,000', false
where not exists (select 1 from public.households where household_number = 'HH-2024-0042');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2024-0018', 'Purok 1 - Centro', '#18 Ilang-Ilang Lane', '₱15,000 - ₱25,000', false
where not exists (select 1 from public.households where household_number = 'HH-2024-0018');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2024-0087', 'Purok 4 - Pag-asa', '#7 Mabini Extension', '₱12,000 - ₱18,000', true
where not exists (select 1 from public.households where household_number = 'HH-2024-0087');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2024-0104', 'Purok 3 - Bukidnon', '#88 Acacia St.', '₱35,000 - ₱50,000', false
where not exists (select 1 from public.households where household_number = 'HH-2024-0104');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2024-0033', 'Purok 5 - San Roque', '#12 Camia Street', 'Below ₱12,000', true
where not exists (select 1 from public.households where household_number = 'HH-2024-0033');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1001', 'Purok 6 - Industrial Zone', '#115 Bonifacio St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1001');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1002', 'Purok 6 - Industrial Zone', '#13 Rizal St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1002');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1003', 'Purok 3 - Bukidnon', '#141 Acacia St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1003');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1004', 'Purok 2 - Riverside', '#97 Rizal St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1004');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1005', 'Purok 5 - San Roque', '#15 Ilang-Ilang Lane, Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1005');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1006', 'Purok 3 - Bukidnon', '#108 Narra Ave., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1006');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1007', 'Purok 2 - Riverside', '#146 Ilang-Ilang Lane, Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1007');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1008', 'Purok 6 - Industrial Zone', '#56 Rosal St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1008');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1009', 'Purok 1 - Centro', '#89 Narra Ave., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1009');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1010', 'Purok 2 - Riverside', '#46 Mangga St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1010');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1011', 'Purok 4 - Pag-asa', '#105 Ilang-Ilang Lane, Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1011');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1012', 'Purok 1 - Centro', '#173 Acacia St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1012');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1013', 'Purok 4 - Pag-asa', '#161 Rizal St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1013');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1014', 'Purok 2 - Riverside', '#178 Mangga St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1014');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1015', 'Purok 4 - Pag-asa', '#84 Rizal St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1015');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1016', 'Purok 6 - Industrial Zone', '#57 Ilang-Ilang Lane, Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1016');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1017', 'Purok 3 - Bukidnon', '#143 Camia St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1017');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1018', 'Purok 5 - San Roque', '#179 Mangga St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1018');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1019', 'Purok 1 - Centro', '#102 Bonifacio St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1019');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1020', 'Purok 5 - San Roque', '#137 Mabini St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1020');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1021', 'Purok 2 - Riverside', '#63 Mabini St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1021');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1022', 'Purok 6 - Industrial Zone', '#54 Mangga St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1022');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1023', 'Purok 5 - San Roque', '#23 Rizal St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1023');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1024', 'Purok 3 - Bukidnon', '#73 Rosal St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1024');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1025', 'Purok 4 - Pag-asa', '#110 Sampaguita St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1025');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1026', 'Purok 5 - San Roque', '#153 Acacia St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1026');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1027', 'Purok 4 - Pag-asa', '#83 Ilang-Ilang Lane, Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1027');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1028', 'Purok 2 - Riverside', '#180 Ilang-Ilang Lane, Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1028');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1029', 'Purok 1 - Centro', '#81 Narra Ave., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1029');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1030', 'Purok 3 - Bukidnon', '#85 Bonifacio St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1030');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1031', 'Purok 2 - Riverside', '#116 Sampaguita St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1031');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1032', 'Purok 1 - Centro', '#99 Sampaguita St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1032');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1033', 'Purok 1 - Centro', '#57 Bonifacio St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1033');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1034', 'Purok 5 - San Roque', '#100 Sampaguita St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1034');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1035', 'Purok 5 - San Roque', '#96 Mangga St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1035');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1036', 'Purok 2 - Riverside', '#103 Bonifacio St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1036');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1037', 'Purok 3 - Bukidnon', '#170 Camia St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1037');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1038', 'Purok 4 - Pag-asa', '#107 Camia St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1038');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1039', 'Purok 4 - Pag-asa', '#82 Sampaguita St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1039');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1040', 'Purok 4 - Pag-asa', '#6 Rosal St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1040');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1041', 'Purok 6 - Industrial Zone', '#53 Rizal St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1041');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1042', 'Purok 3 - Bukidnon', '#68 Acacia St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1042');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1043', 'Purok 6 - Industrial Zone', '#117 Camia St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1043');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1044', 'Purok 6 - Industrial Zone', '#146 Rizal St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1044');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1045', 'Purok 1 - Centro', '#9 Mangga St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1045');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1046', 'Purok 5 - San Roque', '#108 Mangga St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1046');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1047', 'Purok 1 - Centro', '#15 Narra Ave., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1047');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1048', 'Purok 3 - Bukidnon', '#149 Rosal St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1048');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1049', 'Purok 2 - Riverside', '#38 Rosal St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1049');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1050', 'Purok 5 - San Roque', '#90 Sampaguita St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1050');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1051', 'Purok 4 - Pag-asa', '#55 Rosal St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1051');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1052', 'Purok 3 - Bukidnon', '#134 Ilang-Ilang Lane, Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1052');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1053', 'Purok 6 - Industrial Zone', '#56 Rosal St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1053');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1054', 'Purok 6 - Industrial Zone', '#99 Ilang-Ilang Lane, Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1054');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1055', 'Purok 1 - Centro', '#36 Narra Ave., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1055');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1056', 'Purok 5 - San Roque', '#67 Narra Ave., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1056');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1057', 'Purok 6 - Industrial Zone', '#154 Acacia St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1057');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1058', 'Purok 3 - Bukidnon', '#37 Narra Ave., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1058');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1059', 'Purok 4 - Pag-asa', '#22 Narra Ave., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1059');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1060', 'Purok 5 - San Roque', '#78 Rizal St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1060');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1061', 'Purok 3 - Bukidnon', '#9 Mabini St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1061');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1062', 'Purok 2 - Riverside', '#11 Sampaguita St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1062');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1063', 'Purok 6 - Industrial Zone', '#81 Narra Ave., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1063');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1064', 'Purok 4 - Pag-asa', '#49 Camia St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1064');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1065', 'Purok 6 - Industrial Zone', '#1 Rosal St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1065');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1066', 'Purok 2 - Riverside', '#81 Narra Ave., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1066');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1067', 'Purok 1 - Centro', '#113 Camia St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1067');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1068', 'Purok 6 - Industrial Zone', '#13 Sampaguita St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1068');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1069', 'Purok 3 - Bukidnon', '#152 Bonifacio St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1069');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1070', 'Purok 1 - Centro', '#61 Bonifacio St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1070');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1071', 'Purok 1 - Centro', '#149 Rizal St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1071');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1072', 'Purok 6 - Industrial Zone', '#117 Mangga St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1072');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1073', 'Purok 6 - Industrial Zone', '#90 Sampaguita St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1073');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1074', 'Purok 3 - Bukidnon', '#13 Acacia St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1074');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1075', 'Purok 6 - Industrial Zone', '#153 Mangga St., Purok 6', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1075');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1076', 'Purok 3 - Bukidnon', '#120 Mangga St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1076');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1077', 'Purok 2 - Riverside', '#133 Narra Ave., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1077');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1078', 'Purok 3 - Bukidnon', '#11 Sampaguita St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1078');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1079', 'Purok 2 - Riverside', '#91 Sampaguita St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1079');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1080', 'Purok 4 - Pag-asa', '#125 Camia St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1080');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1081', 'Purok 1 - Centro', '#88 Mabini St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1081');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1082', 'Purok 5 - San Roque', '#180 Rosal St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1082');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1083', 'Purok 2 - Riverside', '#96 Acacia St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1083');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1084', 'Purok 5 - San Roque', '#21 Mabini St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1084');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1085', 'Purok 1 - Centro', '#157 Ilang-Ilang Lane, Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1085');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1086', 'Purok 2 - Riverside', '#34 Acacia St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1086');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1087', 'Purok 2 - Riverside', '#92 Acacia St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1087');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1088', 'Purok 3 - Bukidnon', '#56 Sampaguita St., Purok 3', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1088');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1089', 'Purok 1 - Centro', '#49 Mabini St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1089');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1090', 'Purok 5 - San Roque', '#85 Mangga St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1090');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1091', 'Purok 4 - Pag-asa', '#136 Rizal St., Purok 4', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1091');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1092', 'Purok 1 - Centro', '#85 Bonifacio St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1092');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1093', 'Purok 1 - Centro', '#6 Rizal St., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1093');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1094', 'Purok 5 - San Roque', '#57 Bonifacio St., Purok 5', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1094');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1095', 'Purok 2 - Riverside', '#18 Mabini St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1095');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1096', 'Purok 2 - Riverside', '#148 Acacia St., Purok 2', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1096');
insert into public.households (household_number, purok, address, monthly_income_bracket, is_4ps_beneficiary)
select 'HH-2025-1097', 'Purok 1 - Centro', '#95 Narra Ave., Purok 1', '', false
where not exists (select 1 from public.households where household_number = 'HH-2025-1097');

-- Residents
insert into public.residents (resident_number, first_name, middle_name, last_name, suffix, birth_date, gender, civil_status,
  address, purok, household_id, is_household_head, contact_number, email, occupation, is_senior, is_pwd, is_indigent, is_voter,
  registered_date, status, notes)
select v.resident_number, v.first_name, v.middle_name, v.last_name, v.suffix, v.birth_date::date, v.gender, v.civil_status,
  v.address, v.purok, h.id, v.is_household_head, coalesce(v.contact_number, ''), v.email, v.occupation, v.is_senior, v.is_pwd,
  v.is_indigent, v.is_voter, v.registered_date::date, v.status, v.notes
from (values
  ('SA-2024-0012', 'Maria Corazon', 'Del Rosario', 'Santos', null, '1988-05-14', 'Female', 'Married', '#42 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2024-0042', true, '09175550123', 'maria.santos@email.ph', 'Public School Teacher', false, false, false, true, '2018-03-12', 'active', 'Active member of Parents-Teachers Association; verified resident.'),
  ('SA-2024-0013', 'Maria C.', 'D.', 'Santos', null, '1988-05-14', 'Female', 'Married', '42 Sampaguita Street, Purok 2', 'Purok 2 - Riverside', 'HH-2024-0042', false, '09175550123', 'mcsantos88@gmail.com', 'Teacher', false, false, false, true, '2023-11-20', 'active', 'Possible duplicate entered during manual voters masterlist import.'),
  ('SA-2022-0198', 'Eduardo', 'Villanueva', 'Reyes', 'Sr.', '1954-10-22', 'Male', 'Widowed', '#18 Ilang-Ilang Lane, Purok 1', 'Purok 1 - Centro', 'HH-2024-0018', true, '09182224411', null, 'Retired Government Employee', true, false, false, true, '2015-06-10', 'active', 'President of Senior Citizens Chapter Purok 1.'),
  ('SA-2023-0442', 'Juan Paolo', 'Alcantara', 'Mendoza', null, '2001-08-19', 'Male', 'Single', '#7 Mabini Extension, Purok 4', 'Purok 4 - Pag-asa', 'HH-2024-0087', false, '09209876543', 'jp.mendoza@student.edu.ph', 'Recent Graduate / Job Applicant', false, false, false, true, '2021-02-14', 'active', 'Eligible for First-Time Jobseeker certification.'),
  ('SA-2023-0511', 'Theresa', 'Bernardo', 'Lim', null, '1992-12-03', 'Female', 'Married', '#88 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2024-0104', true, '09223338899', 'theresa.lim@bakery.ph', 'Sari-Sari Store & Bakery Owner', false, false, false, true, '2019-09-01', 'active', 'Proprietor of Lim Neighborhood Bakeshop.'),
  ('SA-2021-0089', 'Ramonito', 'Bautista', 'Flores', null, '1976-04-05', 'Male', 'Married', '#12 Camia Street, Purok 5', 'Purok 5 - San Roque', 'HH-2024-0033', true, '09194441122', null, 'Tricycle Driver / HOA Marshal', false, true, false, true, '2016-01-18', 'active', 'PWD ID: PWD-4A-2022-041 (Orthopedic).'),
  ('SA-2015-1000', 'Nicole', 'Rivera', 'Mendoza', null, '1956-08-15', 'Female', 'Married', '#115 Bonifacio St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1001', true, null, null, 'Retired', true, false, false, true, '2020-06-15', 'active', null),
  ('SA-2022-1001', 'Rosa', 'Macaraeg', 'Mendoza', null, '1951-05-22', 'Female', 'Single', '#115 Bonifacio St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1001', false, '09585973850', null, 'Retired', true, false, false, true, '2020-12-15', 'active', null),
  ('SA-2022-1002', 'Christian', 'Aguilar', 'Mendoza', null, '2004-10-11', 'Male', 'Separated', '#115 Bonifacio St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1001', false, '09479770466', null, 'Sari-sari Store Owner', false, true, false, true, '2025-01-15', 'active', null),
  ('SA-2017-1003', 'Jericho', 'Rivera', 'Mendoza', null, '1951-01-22', 'Male', 'Married', '#115 Bonifacio St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1001', false, '09519471869', null, 'Retired', true, false, false, true, '2015-09-15', 'active', null),
  ('SA-2017-1004', 'Ricardo', 'Soriano', 'Mendoza', null, '1960-11-22', 'Male', 'Married', '#115 Bonifacio St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1001', false, '09825057739', null, 'Retired', true, false, false, false, '2025-11-15', 'active', null),
  ('SA-2015-1005', 'Ernesto', 'Macaraeg', 'Torres', null, '1981-06-06', 'Male', 'Single', '#13 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1002', true, '09530064712', null, 'Sari-sari Store Owner', false, false, true, true, '2015-11-15', 'transferred', null),
  ('SA-2025-1006', 'Andrea', 'Lim', 'Salazar', null, '1964-08-23', 'Female', 'Single', '#141 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1003', true, '09313444210', null, 'Teacher', true, false, false, true, '2015-03-15', 'active', null),
  ('SA-2019-1007', 'Noel', 'Tan', 'Salazar', null, '1972-11-12', 'Male', 'Married', '#141 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1003', false, '09265794136', null, 'Call Center Agent', false, true, false, false, '2017-10-15', 'active', null),
  ('SA-2023-1008', 'Ricardo', 'Rivera', 'Salazar', null, '1965-01-04', 'Male', 'Single', '#141 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1003', false, '09129078731', null, 'Construction Worker', true, false, true, true, '2025-05-15', 'active', null),
  ('SA-2021-1009', 'Benjie', 'Cruz', 'Villanueva', null, '1987-03-07', 'Male', 'Single', '#97 Rizal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1004', true, '09262583702', null, 'Retired', false, false, false, true, '2016-07-15', 'active', null),
  ('SA-2025-1010', 'Jericho', 'Medina', 'Villanueva', null, '2000-10-16', 'Male', 'Single', '#97 Rizal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1004', false, '09708984961', null, 'Housewife', false, false, false, true, '2018-03-15', 'active', null),
  ('SA-2023-1011', 'Vincent', 'Aguilar', 'Villanueva', null, '2005-01-11', 'Male', 'Single', '#97 Rizal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1004', false, null, null, 'Student', false, false, true, true, '2022-08-15', 'active', null),
  ('SA-2019-1012', 'Kristine', 'Ocampo', 'Brion', null, '1955-11-22', 'Female', 'Widowed', '#15 Ilang-Ilang Lane, Purok 5', 'Purok 5 - San Roque', 'HH-2025-1005', true, '09401828552', null, 'Retired', true, false, false, true, '2019-05-15', 'active', null),
  ('SA-2022-1013', 'Rosa', 'Rivera', 'Brion', null, '1974-02-27', 'Female', 'Married', '#15 Ilang-Ilang Lane, Purok 5', 'Purok 5 - San Roque', 'HH-2025-1005', false, '09391395086', null, 'Nurse', false, false, false, false, '2024-08-15', 'active', null),
  ('SA-2016-1014', 'Jose', 'Ocampo', 'Flores', null, '1987-10-15', 'Male', 'Widowed', '#108 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1006', true, null, null, 'Call Center Agent', false, false, false, true, '2023-08-15', 'active', null),
  ('SA-2025-1015', 'Cecilia', 'Tan', 'Flores', null, '1985-07-24', 'Female', 'Separated', '#108 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1006', false, '09661785863', null, 'Construction Worker', false, false, false, true, '2016-11-15', 'active', null),
  ('SA-2024-1016', 'Christian', 'Macaraeg', 'Flores', null, '1999-03-10', 'Male', 'Single', '#108 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1006', false, null, null, 'Tricycle Driver', false, false, false, true, '2018-10-15', 'active', null),
  ('SA-2018-1017', 'Ramon', 'Macaraeg', 'Flores', null, '1974-12-14', 'Male', 'Widowed', '#108 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1006', false, '09100153747', null, 'OFW', false, false, false, true, '2018-05-15', 'active', null),
  ('SA-2018-1018', 'Lorna', 'Medina', 'Flores', null, '2004-07-22', 'Female', 'Married', '#108 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1006', false, '09861194565', null, 'Housewife', false, false, false, true, '2022-06-15', 'active', null),
  ('SA-2022-1019', 'Noel', 'Cruz', 'Ramos', null, '1980-02-19', 'Male', 'Married', '#146 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1007', true, '09359684813', null, 'Barangay Health Worker', false, true, false, true, '2018-11-15', 'active', null),
  ('SA-2023-1020', 'Vincent', 'Macaraeg', 'Ramos', null, '1975-01-20', 'Male', 'Widowed', '#146 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1007', false, '09722242112', null, 'Teacher', false, false, false, true, '2019-11-15', 'active', null),
  ('SA-2019-1021', 'Eduardo', 'Medina', 'Ramos', null, '1987-06-22', 'Male', 'Married', '#146 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1007', false, '09423638753', null, 'Unemployed', false, false, false, true, '2015-05-15', 'transferred', null),
  ('SA-2018-1022', 'Rodel', 'Soriano', 'Villanueva', null, '1957-11-19', 'Male', 'Separated', '#56 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1008', true, '09888488347', null, 'Retired', true, false, false, true, '2021-03-15', 'active', null),
  ('SA-2015-1023', 'Joy', 'Ocampo', 'Villanueva', null, '1985-01-04', 'Female', 'Separated', '#56 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1008', false, '09235001893', null, 'Barangay Health Worker', false, false, false, false, '2025-05-15', 'active', null),
  ('SA-2022-1024', 'Juan', 'Soriano', 'Villanueva', null, '1951-06-07', 'Male', 'Separated', '#56 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1008', false, null, null, 'Retired', true, false, false, true, '2019-12-15', 'active', null),
  ('SA-2015-1025', 'Christian', 'Cruz', 'Villanueva', null, '1984-03-03', 'Male', 'Married', '#56 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1008', false, '09373356019', null, 'Housewife', false, false, false, true, '2019-06-15', 'active', null),
  ('SA-2023-1026', 'Jericho', 'Aguilar', 'Villanueva', null, '1994-09-17', 'Male', 'Widowed', '#89 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1009', true, '09681876439', null, 'Construction Worker', false, false, false, true, '2025-02-15', 'transferred', null),
  ('SA-2019-1027', 'Rosa', 'Lim', 'Villanueva', null, '2001-07-17', 'Female', 'Married', '#89 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1009', false, '09164907503', null, 'Vendor', false, false, false, false, '2016-05-15', 'active', null),
  ('SA-2019-1028', 'Liza', 'Lim', 'Villanueva', null, '2003-11-07', 'Female', 'Separated', '#89 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1009', false, '09139449511', null, 'Barangay Health Worker', false, false, false, true, '2019-07-15', 'active', null),
  ('SA-2025-1029', 'Ernesto', 'Soriano', 'Flores', null, '1957-12-11', 'Male', 'Married', '#46 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1010', true, null, null, 'Retired', true, false, true, true, '2015-08-15', 'active', null),
  ('SA-2015-1030', 'Divina', 'Lim', 'Flores', null, '1986-10-18', 'Female', 'Married', '#46 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1010', false, '09168294023', null, 'Nurse', false, false, false, true, '2024-04-15', 'active', null),
  ('SA-2021-1031', 'Jose', 'Ocampo', 'Castillo', null, '1966-08-03', 'Male', 'Married', '#105 Ilang-Ilang Lane, Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1011', true, null, null, 'Barangay Health Worker', true, false, false, true, '2024-03-15', 'active', null),
  ('SA-2019-1032', 'Danilo', 'Soriano', 'Castillo', null, '1965-01-26', 'Male', 'Separated', '#105 Ilang-Ilang Lane, Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1011', false, '09466520853', null, 'Teacher', true, false, false, true, '2019-05-15', 'active', null),
  ('SA-2022-1033', 'Kristine', 'Tan', 'Ramos', null, '1953-12-16', 'Female', 'Single', '#173 Acacia St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1012', true, null, null, 'Retired', true, false, false, true, '2023-01-15', 'active', null),
  ('SA-2019-1034', 'Jericho', 'Rivera', 'Lopez', null, '1979-01-12', 'Male', 'Married', '#161 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1013', true, '09698472793', null, 'Construction Worker', false, false, false, true, '2023-08-15', 'active', null),
  ('SA-2023-1035', 'Cecilia', 'Belen', 'Salazar', null, '1956-01-13', 'Female', 'Married', '#178 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1014', true, null, null, 'Retired', true, false, true, true, '2015-09-15', 'active', null),
  ('SA-2022-1036', 'Jasmine', 'Tan', 'Salazar', null, '1973-08-13', 'Female', 'Married', '#178 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1014', false, '09323794242', null, 'Housewife', false, false, true, true, '2015-02-15', 'active', null),
  ('SA-2021-1037', 'Rodel', 'Rivera', 'Salazar', null, '1973-05-04', 'Male', 'Widowed', '#178 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1014', false, '09918899212', null, 'Barangay Health Worker', false, false, false, false, '2019-12-15', 'active', null),
  ('SA-2020-1038', 'Juan', 'Soriano', 'Salazar', null, '1977-08-19', 'Male', 'Married', '#178 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1014', false, '09251404169', null, 'Barangay Health Worker', false, false, false, true, '2023-05-15', 'active', null),
  ('SA-2020-1039', 'Joshua', 'Tan', 'Salazar', null, '1984-10-03', 'Male', 'Separated', '#178 Mangga St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1014', false, '09426224686', null, 'Sari-sari Store Owner', false, false, false, true, '2020-12-15', 'deceased', null),
  ('SA-2019-1040', 'Jericho', 'Belen', 'Santos', null, '1951-09-09', 'Male', 'Married', '#84 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1015', true, '09953836127', null, 'Retired', true, false, false, true, '2020-01-15', 'active', null),
  ('SA-2019-1041', 'Carlo', 'Rivera', 'Santos', null, '1965-12-07', 'Male', 'Separated', '#84 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1015', false, '09533848669', null, 'Unemployed', true, false, true, true, '2021-06-15', 'transferred', null),
  ('SA-2025-1042', 'Paolo', 'Cruz', 'Santos', null, '1953-09-08', 'Male', 'Separated', '#84 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1015', false, null, null, 'Retired', true, false, true, true, '2023-03-15', 'active', null),
  ('SA-2017-1043', 'Angelica', 'Belen', 'Santos', null, '1993-03-24', 'Female', 'Widowed', '#84 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1015', false, '09335313307', null, 'Tricycle Driver', false, false, false, true, '2015-11-15', 'active', null),
  ('SA-2016-1044', 'Juan', 'Cruz', 'Flores', null, '1986-01-24', 'Male', 'Married', '#57 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1016', true, '09761647852', null, 'Tricycle Driver', false, false, false, true, '2016-03-15', 'active', null),
  ('SA-2023-1045', 'Eduardo', 'Rivera', 'Flores', null, '1978-09-23', 'Male', 'Single', '#57 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1016', false, '09109055166', null, 'Teacher', false, false, false, true, '2025-08-15', 'active', null),
  ('SA-2015-1046', 'Vincent', 'Lim', 'Flores', null, '1973-08-22', 'Male', 'Widowed', '#57 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1016', false, '09902121747', null, 'Nurse', false, false, false, true, '2016-04-15', 'active', null),
  ('SA-2019-1047', 'Nicole', 'Belen', 'Flores', null, '1964-05-11', 'Female', 'Married', '#57 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1016', false, '09820923836', null, 'Construction Worker', true, false, false, true, '2018-05-15', 'deceased', null),
  ('SA-2016-1048', 'Ricardo', 'Belen', 'Aquino', null, '1985-01-15', 'Male', 'Married', '#143 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1017', true, null, null, 'Housewife', false, false, false, true, '2023-03-15', 'active', null),
  ('SA-2017-1049', 'Paolo', 'Medina', 'Aquino', null, '1968-08-13', 'Male', 'Married', '#143 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1017', false, null, null, 'Farmer', false, false, false, true, '2018-07-15', 'active', null),
  ('SA-2018-1050', 'Rosa', 'Macaraeg', 'Aquino', null, '1960-08-10', 'Female', 'Widowed', '#143 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1017', false, null, null, 'Retired', true, false, false, true, '2022-05-15', 'active', null),
  ('SA-2021-1051', 'Rowena', 'Aguilar', 'Aquino', null, '1953-09-17', 'Female', 'Married', '#143 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1017', false, '09820463138', null, 'Retired', true, false, false, true, '2022-01-15', 'active', null),
  ('SA-2023-1052', 'Marites', 'Soriano', 'Aquino', null, '1990-07-13', 'Female', 'Married', '#143 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1017', false, '09285529273', null, 'Call Center Agent', false, false, false, true, '2024-05-15', 'active', null),
  ('SA-2022-1053', 'Ernesto', 'Aguilar', 'Castillo', null, '1976-02-07', 'Male', 'Single', '#179 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1018', true, '09157941677', null, 'Sari-sari Store Owner', false, false, false, true, '2024-11-15', 'active', null),
  ('SA-2025-1054', 'Mark', 'Belen', 'Castillo', null, '1982-02-02', 'Male', 'Married', '#179 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1018', false, '09306749177', null, 'Construction Worker', false, false, true, false, '2017-10-15', 'active', null),
  ('SA-2020-1055', 'Jasmine', 'Belen', 'Castillo', null, '1953-07-19', 'Female', 'Widowed', '#179 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1018', false, null, null, 'Retired', true, false, false, true, '2020-06-15', 'active', null),
  ('SA-2018-1056', 'Rodel', 'Soriano', 'Garcia', null, '1981-08-28', 'Male', 'Married', '#102 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1019', true, '09613139031', null, 'Sari-sari Store Owner', false, false, false, true, '2017-10-15', 'active', null),
  ('SA-2024-1057', 'Danilo', 'Lim', 'Garcia', null, '1993-08-09', 'Male', 'Married', '#102 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1019', false, '09848930037', null, 'OFW', false, false, true, false, '2016-11-15', 'active', null),
  ('SA-2015-1058', 'Joy', 'Macaraeg', 'Garcia', null, '1967-08-06', 'Female', 'Married', '#102 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1019', false, '09233311614', null, 'Call Center Agent', false, false, false, true, '2024-04-15', 'active', null),
  ('SA-2019-1059', 'John Paul', 'Macaraeg', 'Garcia', null, '1998-07-07', 'Male', 'Married', '#102 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1019', false, '09692317761', null, 'Vendor', false, false, false, true, '2017-10-15', 'active', null),
  ('SA-2018-1060', 'Eduardo', 'Macaraeg', 'Manalo', null, '1986-06-03', 'Male', 'Married', '#137 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1020', true, '09273469824', null, 'Sari-sari Store Owner', false, false, false, false, '2017-02-15', 'active', null),
  ('SA-2019-1061', 'Maria', 'Tan', 'Manalo', null, '2005-12-15', 'Female', 'Single', '#137 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1020', false, '09578444843', null, 'Student', false, false, false, true, '2024-05-15', 'active', null),
  ('SA-2019-1062', 'Joshua', 'Macaraeg', 'Manalo', null, '1980-03-09', 'Male', 'Married', '#137 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1020', false, '09751834418', null, 'Call Center Agent', false, false, false, true, '2019-07-15', 'active', null),
  ('SA-2025-1063', 'Nicole', 'Ocampo', 'Manalo', null, '1988-07-13', 'Female', 'Married', '#137 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1020', false, null, null, 'Nurse', false, false, false, true, '2015-01-15', 'active', null),
  ('SA-2016-1064', 'Rodel', 'Medina', 'Manalo', null, '1971-02-10', 'Male', 'Married', '#137 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1020', false, '09756102392', null, 'Call Center Agent', false, false, true, true, '2019-08-15', 'active', null),
  ('SA-2024-1065', 'Nicole', 'Cruz', 'Dimaculangan', null, '1977-08-05', 'Female', 'Single', '#63 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1021', true, '09440264456', null, 'Tricycle Driver', false, false, false, true, '2016-06-15', 'active', null),
  ('SA-2021-1066', 'Teresa', 'Tan', 'Dimaculangan', null, '2002-10-02', 'Female', 'Separated', '#63 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1021', false, '09661925774', null, 'Vendor', false, false, true, true, '2025-07-15', 'active', null),
  ('SA-2015-1067', 'Mark', 'Macaraeg', 'Dimaculangan', null, '1973-07-27', 'Male', 'Married', '#63 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1021', false, '09447189862', null, 'OFW', false, false, false, true, '2019-05-15', 'active', null),
  ('SA-2015-1068', 'Ana', 'Rivera', 'Dimaculangan', null, '1976-02-05', 'Female', 'Married', '#63 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1021', false, '09594683182', null, 'Housewife', false, false, false, true, '2022-03-15', 'active', null),
  ('SA-2015-1069', 'Cecilia', 'Ocampo', 'Dimaculangan', null, '1994-02-03', 'Female', 'Married', '#63 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1021', false, '09237084673', null, 'Sari-sari Store Owner', false, false, false, true, '2022-11-15', 'active', null),
  ('SA-2017-1070', 'Ricardo', 'Rivera', 'Domingo', null, '1990-11-15', 'Male', 'Married', '#54 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1022', true, null, null, 'Unemployed', false, false, false, true, '2019-10-15', 'active', null),
  ('SA-2020-1071', 'Ricardo', 'Belen', 'Domingo', null, '2006-03-26', 'Male', 'Single', '#54 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1022', false, '09107216471', null, 'Student', false, false, false, true, '2018-06-15', 'active', null),
  ('SA-2023-1072', 'Juan', 'Medina', 'Domingo', null, '1957-03-08', 'Male', 'Widowed', '#54 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1022', false, '09548293447', null, 'Retired', true, false, false, true, '2015-04-15', 'active', null),
  ('SA-2023-1073', 'Ramon', 'Cruz', 'Domingo', null, '1957-05-23', 'Male', 'Single', '#54 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1022', false, '09913927316', null, 'Retired', true, false, false, false, '2017-09-15', 'active', null),
  ('SA-2025-1074', 'Maria', 'Aguilar', 'Brion', null, '1957-06-20', 'Female', 'Married', '#23 Rizal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1023', true, '09500722587', null, 'Retired', true, false, false, true, '2025-12-15', 'active', null),
  ('SA-2024-1075', 'Cecilia', 'Lim', 'Brion', null, '1958-05-06', 'Female', 'Married', '#23 Rizal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1023', false, null, null, 'Retired', true, false, false, true, '2015-11-15', 'active', null),
  ('SA-2025-1076', 'Kristine', 'Rivera', 'Brion', null, '1999-06-01', 'Female', 'Married', '#23 Rizal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1023', false, null, null, 'Housewife', false, false, false, true, '2015-08-15', 'active', null),
  ('SA-2022-1077', 'Liza', 'Rivera', 'Bautista', null, '1953-05-09', 'Female', 'Married', '#73 Rosal St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1024', true, '09672869287', null, 'Retired', true, false, false, false, '2018-03-15', 'active', null),
  ('SA-2021-1078', 'Rowena', 'Ocampo', 'Bautista', null, '1989-10-05', 'Female', 'Married', '#73 Rosal St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1024', false, '09259252214', null, 'Housewife', false, false, true, false, '2018-12-15', 'active', null),
  ('SA-2023-1079', 'Lorna', 'Tan', 'Bautista', null, '1993-10-24', 'Female', 'Married', '#73 Rosal St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1024', false, '09428997721', null, 'Farmer', false, false, false, true, '2025-04-15', 'active', null),
  ('SA-2022-1080', 'Rowena', 'Macaraeg', 'Bautista', null, '2006-04-09', 'Female', 'Single', '#73 Rosal St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1024', false, '09918583537', null, 'Student', false, false, true, true, '2022-01-15', 'active', null),
  ('SA-2025-1081', 'Ernesto', 'Medina', 'Aquino', null, '1981-08-16', 'Male', 'Single', '#110 Sampaguita St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1025', true, '09975095774', null, 'Tricycle Driver', false, false, true, true, '2023-08-15', 'active', null),
  ('SA-2015-1082', 'Benjie', 'Macaraeg', 'Aquino', null, '1973-10-14', 'Male', 'Single', '#153 Acacia St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1026', true, '09602856327', null, 'Nurse', false, false, false, true, '2023-05-15', 'active', null),
  ('SA-2024-1083', 'John Paul', 'Soriano', 'Aquino', null, '1973-06-06', 'Male', 'Single', '#153 Acacia St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1026', false, '09456426711', null, 'Construction Worker', false, false, false, true, '2017-10-15', 'transferred', null),
  ('SA-2019-1084', 'Joshua', 'Lim', 'Pascual', null, '1980-09-06', 'Male', 'Separated', '#83 Ilang-Ilang Lane, Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1027', true, null, null, 'Unemployed', false, false, false, true, '2021-08-15', 'active', null),
  ('SA-2017-1085', 'Nicole', 'Medina', 'Pascual', null, '1978-05-26', 'Female', 'Separated', '#83 Ilang-Ilang Lane, Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1027', false, '09296744847', null, 'Barangay Health Worker', false, false, false, false, '2015-11-15', 'active', null),
  ('SA-2024-1086', 'Kristine', 'Macaraeg', 'Manalo', null, '1958-04-15', 'Female', 'Married', '#180 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1028', true, null, null, 'Retired', true, false, true, true, '2021-12-15', 'active', null),
  ('SA-2024-1087', 'Joy', 'Soriano', 'Manalo', null, '2001-01-04', 'Female', 'Separated', '#180 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1028', false, null, null, 'Tricycle Driver', false, false, false, true, '2018-09-15', 'active', null),
  ('SA-2018-1088', 'Maria', 'Ocampo', 'Manalo', null, '1963-04-03', 'Female', 'Married', '#180 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1028', false, '09532804292', null, 'Sari-sari Store Owner', true, true, false, true, '2022-08-15', 'active', null),
  ('SA-2023-1089', 'Elena', 'Soriano', 'Manalo', null, '1976-04-10', 'Female', 'Separated', '#180 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1028', false, '09102868835', null, 'Construction Worker', false, false, false, true, '2021-06-15', 'active', null),
  ('SA-2024-1090', 'Rowena', 'Cruz', 'Manalo', null, '1998-03-27', 'Female', 'Married', '#180 Ilang-Ilang Lane, Purok 2', 'Purok 2 - Riverside', 'HH-2025-1028', false, null, null, 'Construction Worker', false, false, false, false, '2021-08-15', 'active', null),
  ('SA-2025-1091', 'Elena', 'Belen', 'Navarro', null, '1954-01-11', 'Female', 'Married', '#81 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1029', true, '09270449521', null, 'Retired', true, false, false, false, '2021-08-15', 'active', null),
  ('SA-2018-1092', 'Ricardo', 'Lim', 'Cuevas', null, '1973-01-04', 'Male', 'Married', '#85 Bonifacio St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1030', true, '09780381042', null, 'Housewife', false, false, true, true, '2020-05-15', 'active', null),
  ('SA-2020-1093', 'Rodel', 'Tan', 'Cuevas', null, '1986-08-14', 'Male', 'Married', '#85 Bonifacio St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1030', false, null, null, 'Housewife', false, false, false, true, '2018-10-15', 'transferred', null),
  ('SA-2019-1094', 'Joy', 'Belen', 'Ramos', null, '1952-03-16', 'Female', 'Married', '#116 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1031', true, '09465660168', null, 'Retired', true, false, true, true, '2023-02-15', 'active', null),
  ('SA-2021-1095', 'Rolando', 'Macaraeg', 'Brion', null, '1985-08-13', 'Male', 'Separated', '#99 Sampaguita St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1032', true, null, null, 'Farmer', false, false, false, true, '2020-04-15', 'active', null),
  ('SA-2015-1096', 'John Paul', 'Cruz', 'Brion', null, '1985-09-01', 'Male', 'Married', '#99 Sampaguita St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1032', false, '09666978319', null, 'OFW', false, false, false, true, '2018-01-15', 'active', null),
  ('SA-2021-1097', 'Ramon', 'Rivera', 'Brion', null, '1989-05-17', 'Male', 'Widowed', '#99 Sampaguita St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1032', false, '09954842576', null, 'Housewife', false, false, false, true, '2023-06-15', 'deceased', null),
  ('SA-2020-1098', 'Ricardo', 'Belen', 'Brion', null, '1970-09-14', 'Male', 'Single', '#99 Sampaguita St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1032', false, '09354194360', null, 'Vendor', false, false, false, true, '2018-06-15', 'transferred', null),
  ('SA-2023-1099', 'Vincent', 'Aguilar', 'Villanueva', null, '1968-06-14', 'Male', 'Widowed', '#57 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1033', true, '09577857208', null, 'Sari-sari Store Owner', false, false, false, true, '2024-05-15', 'active', null),
  ('SA-2019-1100', 'Nicole', 'Soriano', 'Villanueva', null, '1973-03-25', 'Female', 'Married', '#57 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1033', false, '09418439597', null, 'Mechanic', false, false, false, true, '2017-12-15', 'active', null),
  ('SA-2025-1101', 'Rolando', 'Tan', 'Villanueva', null, '1985-08-14', 'Male', 'Married', '#57 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1033', false, null, null, 'Retired', false, false, false, true, '2015-04-15', 'active', null),
  ('SA-2021-1102', 'Rowena', 'Soriano', 'Villanueva', null, '1996-08-13', 'Female', 'Separated', '#57 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1033', false, '09702518159', null, 'Mechanic', false, false, false, false, '2016-11-15', 'active', null),
  ('SA-2024-1103', 'Benjie', 'Aguilar', 'Dimaculangan', null, '1981-11-04', 'Male', 'Separated', '#100 Sampaguita St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1034', true, null, null, 'Student', false, false, false, true, '2016-02-15', 'active', null),
  ('SA-2019-1104', 'Rosa', 'Aguilar', 'Dimaculangan', null, '1970-05-27', 'Female', 'Separated', '#100 Sampaguita St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1034', false, null, null, 'Unemployed', false, false, false, true, '2021-08-15', 'active', null),
  ('SA-2023-1105', 'Benjie', 'Macaraeg', 'Manalo', null, '1959-06-18', 'Male', 'Married', '#96 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1035', true, '09952110784', null, 'Retired', true, false, false, true, '2017-08-15', 'active', null),
  ('SA-2022-1106', 'Eduardo', 'Lim', 'Manalo', null, '2000-10-12', 'Male', 'Married', '#96 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1035', false, null, null, 'Unemployed', false, false, false, true, '2025-12-15', 'active', null),
  ('SA-2018-1107', 'Rosa', 'Ocampo', 'Manalo', null, '1952-01-24', 'Female', 'Separated', '#96 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1035', false, '09184992342', null, 'Retired', true, false, false, true, '2025-11-15', 'active', null),
  ('SA-2020-1108', 'Andrea', 'Macaraeg', 'Manalo', null, '2006-12-23', 'Female', 'Single', '#96 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1035', false, '09666732136', null, 'Student', false, false, false, true, '2024-12-15', 'active', null),
  ('SA-2016-1109', 'Juan', 'Lim', 'Perez', null, '1986-06-25', 'Male', 'Married', '#103 Bonifacio St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1036', true, '09420577217', null, 'Farmer', false, false, false, false, '2024-08-15', 'active', null),
  ('SA-2023-1110', 'Ramon', 'Lim', 'Perez', null, '1968-05-06', 'Male', 'Married', '#103 Bonifacio St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1036', false, null, null, 'Tricycle Driver', false, false, false, true, '2019-08-15', 'active', null),
  ('SA-2024-1111', 'Rodel', 'Rivera', 'Perez', null, '1986-09-21', 'Male', 'Widowed', '#103 Bonifacio St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1036', false, '09383369411', null, 'Mechanic', false, false, true, true, '2020-01-15', 'active', null),
  ('SA-2018-1112', 'Marites', 'Rivera', 'Perez', null, '1995-05-22', 'Female', 'Single', '#103 Bonifacio St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1036', false, '09329216422', null, 'Sari-sari Store Owner', false, false, true, true, '2021-09-15', 'active', null),
  ('SA-2019-1113', 'Andrea', 'Tan', 'Villanueva', null, '1966-09-17', 'Female', 'Married', '#170 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1037', true, null, null, 'Retired', true, false, false, true, '2018-02-15', 'active', null),
  ('SA-2016-1114', 'Danilo', 'Macaraeg', 'Villanueva', null, '2002-07-09', 'Male', 'Married', '#170 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1037', false, '09524767905', null, 'OFW', false, false, true, true, '2024-11-15', 'active', null),
  ('SA-2018-1115', 'Teresa', 'Medina', 'Villanueva', null, '1965-05-17', 'Female', 'Widowed', '#170 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1037', false, '09442801090', null, 'Mechanic', true, false, false, true, '2016-10-15', 'active', null),
  ('SA-2018-1116', 'Joy', 'Lim', 'Villanueva', null, '1990-05-27', 'Female', 'Widowed', '#170 Camia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1037', false, '09619945329', null, 'Housewife', false, false, false, true, '2024-07-15', 'active', null),
  ('SA-2019-1117', 'Ana', 'Rivera', 'Cuevas', null, '1991-11-21', 'Female', 'Married', '#107 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1038', true, '09177555486', null, 'Call Center Agent', false, false, false, true, '2023-06-15', 'active', null),
  ('SA-2016-1118', 'Juan', 'Macaraeg', 'Cuevas', null, '1970-03-26', 'Male', 'Married', '#107 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1038', false, '09421456990', null, 'Retired', false, false, false, true, '2023-12-15', 'deceased', null),
  ('SA-2020-1119', 'Arnel', 'Ocampo', 'Cuevas', null, '1974-10-09', 'Male', 'Married', '#107 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1038', false, '09503094041', null, 'Sari-sari Store Owner', false, false, false, true, '2025-06-15', 'active', null),
  ('SA-2025-1120', 'Mark', 'Medina', 'Cuevas', null, '1954-06-25', 'Male', 'Separated', '#107 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1038', false, '09920418270', null, 'Retired', true, false, false, true, '2024-07-15', 'active', null),
  ('SA-2017-1121', 'Camille', 'Macaraeg', 'Pascual', null, '1966-02-28', 'Female', 'Single', '#82 Sampaguita St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1039', true, '09225539931', null, 'Barangay Health Worker', true, false, false, true, '2023-11-15', 'active', null),
  ('SA-2016-1122', 'Juan', 'Aguilar', 'Pascual', null, '1958-10-11', 'Male', 'Married', '#82 Sampaguita St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1039', false, '09859446219', null, 'Retired', true, false, false, true, '2022-05-15', 'active', null),
  ('SA-2017-1123', 'Ramon', 'Rivera', 'Pascual', null, '1994-10-25', 'Male', 'Married', '#82 Sampaguita St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1039', false, '09898265822', null, 'Mechanic', false, false, false, true, '2016-06-15', 'active', null),
  ('SA-2023-1124', 'Marites', 'Soriano', 'Domingo', null, '1985-01-11', 'Female', 'Single', '#6 Rosal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1040', true, null, null, 'Call Center Agent', false, false, false, true, '2020-12-15', 'active', null),
  ('SA-2017-1125', 'Rowena', 'Lim', 'Navarro', null, '1961-05-20', 'Female', 'Married', '#53 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1041', true, '09894569544', null, 'Retired', true, false, false, true, '2022-03-15', 'active', null),
  ('SA-2017-1126', 'Vincent', 'Rivera', 'Navarro', null, '1978-11-18', 'Male', 'Single', '#53 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1041', false, '09641195806', null, 'Call Center Agent', false, false, false, true, '2020-07-15', 'active', null),
  ('SA-2023-1127', 'Divina', 'Tan', 'Navarro', null, '2001-07-05', 'Female', 'Single', '#53 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1041', false, null, null, 'Vendor', false, false, true, true, '2025-03-15', 'active', null),
  ('SA-2023-1128', 'Gloria', 'Rivera', 'Navarro', null, '1985-12-09', 'Female', 'Widowed', '#53 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1041', false, '09537228929', null, 'Vendor', false, false, false, true, '2015-11-15', 'active', null),
  ('SA-2016-1129', 'Elena', 'Belen', 'Navarro', null, '1999-09-21', 'Female', 'Married', '#53 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1041', false, '09953070523', null, 'Vendor', false, false, false, true, '2020-06-15', 'active', null),
  ('SA-2022-1130', 'Marites', 'Tan', 'Perez', null, '1961-10-13', 'Female', 'Widowed', '#68 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1042', true, '09105237168', null, 'Retired', true, false, true, true, '2019-03-15', 'active', null),
  ('SA-2024-1131', 'Camille', 'Aguilar', 'Perez', null, '1989-01-01', 'Female', 'Married', '#68 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1042', false, '09953664396', null, 'Call Center Agent', false, false, false, true, '2024-04-15', 'active', null),
  ('SA-2018-1132', 'Joshua', 'Macaraeg', 'Perez', null, '1981-06-28', 'Male', 'Separated', '#68 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1042', false, '09433277722', null, 'Teacher', false, false, true, true, '2022-12-15', 'active', null),
  ('SA-2024-1133', 'Jasmine', 'Tan', 'Perez', null, '1967-07-21', 'Female', 'Separated', '#68 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1042', false, '09561704698', null, 'Teacher', false, false, false, true, '2021-06-15', 'active', null),
  ('SA-2025-1134', 'Elena', 'Tan', 'Perez', null, '1975-02-17', 'Female', 'Widowed', '#68 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1042', false, '09572664130', null, 'Construction Worker', false, false, false, true, '2018-03-15', 'active', null),
  ('SA-2024-1135', 'Jericho', 'Rivera', 'Pascual', null, '1988-05-02', 'Male', 'Married', '#117 Camia St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1043', true, '09888930570', null, 'Vendor', false, true, false, true, '2017-06-15', 'active', null),
  ('SA-2020-1136', 'Ernesto', 'Tan', 'Pascual', null, '1957-11-25', 'Male', 'Married', '#117 Camia St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1043', false, '09988172216', null, 'Retired', true, false, false, true, '2015-04-15', 'active', null),
  ('SA-2019-1137', 'Teresa', 'Aguilar', 'Pascual', null, '2001-09-15', 'Female', 'Married', '#117 Camia St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1043', false, '09184428940', null, 'Vendor', false, false, false, true, '2021-06-15', 'transferred', null),
  ('SA-2015-1138', 'Benjie', 'Cruz', 'Ramos', null, '1956-09-23', 'Male', 'Widowed', '#146 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1044', true, '09197892332', null, 'Retired', true, false, true, true, '2020-07-15', 'active', null),
  ('SA-2017-1139', 'Camille', 'Macaraeg', 'Ramos', null, '1975-10-25', 'Female', 'Married', '#146 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1044', false, '09696182234', null, 'Farmer', false, false, false, true, '2025-09-15', 'active', null),
  ('SA-2025-1140', 'Noel', 'Cruz', 'Ramos', null, '1981-10-18', 'Male', 'Married', '#146 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1044', false, '09879740868', null, 'Mechanic', false, false, false, true, '2018-08-15', 'active', null),
  ('SA-2025-1141', 'Eduardo', 'Cruz', 'Ramos', null, '1971-02-25', 'Male', 'Widowed', '#146 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1044', false, '09947364335', null, 'OFW', false, false, false, true, '2023-09-15', 'active', null),
  ('SA-2016-1142', 'Grace', 'Medina', 'Ramos', null, '1976-07-16', 'Female', 'Married', '#146 Rizal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1044', false, '09423889959', null, 'Unemployed', false, false, false, true, '2022-05-15', 'active', null),
  ('SA-2025-1143', 'Arnel', 'Rivera', 'Pascual', null, '1985-06-06', 'Male', 'Married', '#9 Mangga St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1045', true, null, null, 'Tricycle Driver', false, false, false, true, '2023-03-15', 'active', null),
  ('SA-2020-1144', 'Grace', 'Ocampo', 'Pascual', null, '1977-05-05', 'Female', 'Married', '#9 Mangga St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1045', false, '09875609611', null, 'Teacher', false, true, false, true, '2024-06-15', 'active', null),
  ('SA-2022-1145', 'Divina', 'Aguilar', 'Dela Cruz', null, '1947-03-21', 'Female', 'Widowed', '#108 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1046', true, '09683344310', null, 'Retired', true, false, false, true, '2017-03-15', 'active', null),
  ('SA-2019-1146', 'Ricardo', 'Tan', 'Dela Cruz', null, '1997-05-16', 'Male', 'Widowed', '#108 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1046', false, '09169315422', null, 'Teacher', false, false, false, true, '2015-04-15', 'active', null),
  ('SA-2015-1147', 'Joshua', 'Lim', 'Dela Cruz', null, '1962-02-10', 'Male', 'Married', '#108 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1046', false, '09948478171', null, 'Call Center Agent', true, false, true, true, '2019-08-15', 'active', null),
  ('SA-2020-1148', 'Noel', 'Aguilar', 'Dela Cruz', null, '1956-01-13', 'Male', 'Married', '#108 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1046', false, null, null, 'Retired', true, false, true, true, '2021-02-15', 'active', null),
  ('SA-2023-1149', 'Carlo', 'Cruz', 'Dimaculangan', null, '1992-08-16', 'Male', 'Widowed', '#15 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1047', true, '09799008780', null, 'Mechanic', false, false, false, true, '2017-03-15', 'active', null),
  ('SA-2021-1150', 'Liza', 'Tan', 'Dimaculangan', null, '1978-06-13', 'Female', 'Married', '#15 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1047', false, '09729518611', null, 'Nurse', false, false, false, true, '2020-08-15', 'active', null),
  ('SA-2024-1151', 'Noel', 'Lim', 'Manalo', null, '1969-08-02', 'Male', 'Married', '#149 Rosal St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1048', true, '09425913725', null, 'Student', false, false, false, true, '2024-09-15', 'active', null),
  ('SA-2017-1152', 'Maria', 'Rivera', 'Manalo', null, '1990-04-22', 'Female', 'Widowed', '#149 Rosal St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1048', false, '09466867834', null, 'Student', false, true, false, true, '2024-11-15', 'active', null),
  ('SA-2021-1153', 'Divina', 'Ocampo', 'Villanueva', null, '1980-10-03', 'Female', 'Widowed', '#38 Rosal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1049', true, '09777547549', null, 'Student', false, false, false, true, '2018-10-15', 'transferred', null),
  ('SA-2023-1154', 'John Paul', 'Cruz', 'Villanueva', null, '1972-09-27', 'Male', 'Single', '#38 Rosal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1049', false, '09663502713', null, 'Unemployed', false, false, false, false, '2025-01-15', 'active', null),
  ('SA-2015-1155', 'Jericho', 'Ocampo', 'Villanueva', null, '1965-09-03', 'Male', 'Married', '#38 Rosal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1049', false, null, null, 'Construction Worker', true, false, true, true, '2020-07-15', 'active', null),
  ('SA-2024-1156', 'Cecilia', 'Rivera', 'Villanueva', null, '1965-09-24', 'Female', 'Married', '#38 Rosal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1049', false, '09965020024', null, 'Construction Worker', true, false, false, true, '2016-12-15', 'active', null),
  ('SA-2020-1157', 'Mark', 'Tan', 'Villanueva', null, '1980-11-25', 'Male', 'Married', '#38 Rosal St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1049', false, '09161550253', null, 'Student', false, false, false, true, '2017-12-15', 'active', null),
  ('SA-2022-1158', 'Angelica', 'Soriano', 'Castillo', null, '1948-08-18', 'Female', 'Separated', '#90 Sampaguita St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1050', true, '09726098355', null, 'Retired', true, false, false, true, '2018-11-15', 'active', null),
  ('SA-2025-1159', 'Lorna', 'Macaraeg', 'Castillo', null, '1953-09-09', 'Female', 'Married', '#90 Sampaguita St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1050', false, '09604023172', null, 'Retired', true, false, false, true, '2020-01-15', 'active', null),
  ('SA-2023-1160', 'Joshua', 'Aguilar', 'Castillo', null, '2000-09-17', 'Male', 'Widowed', '#90 Sampaguita St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1050', false, '09927913697', null, 'Vendor', false, false, false, true, '2023-05-15', 'active', null),
  ('SA-2025-1161', 'Camille', 'Tan', 'Castillo', null, '1976-11-07', 'Female', 'Married', '#90 Sampaguita St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1050', false, null, null, 'Housewife', false, false, false, true, '2020-12-15', 'active', null),
  ('SA-2023-1162', 'Ernesto', 'Aguilar', 'Pascual', null, '1994-02-21', 'Male', 'Single', '#55 Rosal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1051', true, '09864242671', null, 'Vendor', false, false, false, true, '2015-01-15', 'transferred', null),
  ('SA-2018-1163', 'Rowena', 'Aguilar', 'Pascual', null, '1955-08-01', 'Female', 'Married', '#55 Rosal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1051', false, '09915383068', null, 'Retired', true, false, false, true, '2017-08-15', 'active', null),
  ('SA-2017-1164', 'Gloria', 'Belen', 'Pascual', null, '1970-06-17', 'Female', 'Married', '#55 Rosal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1051', false, null, null, 'Student', false, false, false, true, '2015-11-15', 'transferred', null),
  ('SA-2024-1165', 'Maria', 'Medina', 'Pascual', null, '1964-08-11', 'Female', 'Separated', '#55 Rosal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1051', false, null, null, 'Mechanic', true, false, false, true, '2022-01-15', 'active', null),
  ('SA-2018-1166', 'Angelica', 'Rivera', 'Lopez', null, '1981-08-08', 'Female', 'Married', '#134 Ilang-Ilang Lane, Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1052', true, '09547273100', null, 'Construction Worker', false, false, true, false, '2023-07-15', 'active', null),
  ('SA-2015-1167', 'Liza', 'Cruz', 'Lopez', null, '1986-01-07', 'Female', 'Married', '#134 Ilang-Ilang Lane, Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1052', false, null, null, 'Nurse', false, true, false, true, '2019-02-15', 'active', null),
  ('SA-2015-1168', 'Gloria', 'Medina', 'Lopez', null, '1959-12-19', 'Female', 'Separated', '#134 Ilang-Ilang Lane, Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1052', false, '09416910421', null, 'Retired', true, false, false, true, '2020-11-15', 'active', null),
  ('SA-2022-1169', 'Rolando', 'Belen', 'Dimaculangan', null, '1966-03-04', 'Male', 'Married', '#56 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1053', true, '09903473689', null, 'Vendor', true, false, true, true, '2022-12-15', 'active', null),
  ('SA-2022-1170', 'Juan', 'Macaraeg', 'Lopez', null, '1976-08-10', 'Male', 'Widowed', '#99 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1054', true, '09400411807', null, 'Farmer', false, false, false, true, '2023-12-15', 'active', null),
  ('SA-2022-1171', 'Jose', 'Aguilar', 'Lopez', null, '1955-12-09', 'Male', 'Single', '#99 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1054', false, '09994814214', null, 'Retired', true, false, false, false, '2015-06-15', 'active', null),
  ('SA-2017-1172', 'Danilo', 'Rivera', 'Lopez', null, '2003-06-19', 'Male', 'Married', '#99 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1054', false, '09557078633', null, 'Vendor', false, false, false, true, '2016-11-15', 'deceased', null),
  ('SA-2016-1173', 'Divina', 'Medina', 'Lopez', null, '1975-01-10', 'Female', 'Widowed', '#99 Ilang-Ilang Lane, Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1054', false, '09422421420', null, 'Sari-sari Store Owner', false, false, false, true, '2021-05-15', 'active', null),
  ('SA-2021-1174', 'Jericho', 'Cruz', 'Pascual', null, '1979-06-20', 'Male', 'Widowed', '#36 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1055', true, '09940029408', null, 'Student', false, false, false, true, '2020-09-15', 'active', null),
  ('SA-2021-1175', 'Grace', 'Macaraeg', 'Pascual', null, '2001-05-25', 'Female', 'Married', '#36 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1055', false, '09420456702', null, 'Nurse', false, false, false, true, '2018-09-15', 'active', null),
  ('SA-2015-1176', 'Carlo', 'Macaraeg', 'Gonzales', null, '1987-01-28', 'Male', 'Married', '#67 Narra Ave., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1056', true, '09144898631', null, 'Housewife', false, false, false, true, '2015-02-15', 'active', null),
  ('SA-2016-1177', 'Grace', 'Tan', 'Gonzales', null, '1972-04-21', 'Female', 'Separated', '#67 Narra Ave., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1056', false, '09139085163', null, 'Mechanic', false, false, false, true, '2017-11-15', 'active', null),
  ('SA-2024-1178', 'Rosa', 'Belen', 'Gonzales', null, '1969-05-01', 'Female', 'Widowed', '#67 Narra Ave., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1056', false, '09251242586', null, 'Retired', false, false, false, true, '2017-10-15', 'deceased', null),
  ('SA-2025-1179', 'Divina', 'Rivera', 'Gonzales', null, '1975-12-10', 'Female', 'Married', '#67 Narra Ave., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1056', false, '09672143557', null, 'Farmer', false, false, false, true, '2022-09-15', 'active', null),
  ('SA-2018-1180', 'Ramon', 'Medina', 'Dimaculangan', null, '1991-02-14', 'Male', 'Separated', '#154 Acacia St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1057', true, '09833406507', null, 'Farmer', false, false, false, true, '2022-09-15', 'active', null),
  ('SA-2020-1181', 'Noel', 'Soriano', 'Dimaculangan', null, '1969-11-25', 'Male', 'Widowed', '#154 Acacia St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1057', false, '09609574350', null, 'OFW', false, false, false, true, '2023-04-15', 'active', null),
  ('SA-2016-1182', 'Juan', 'Ocampo', 'Dimaculangan', null, '1995-12-09', 'Male', 'Single', '#154 Acacia St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1057', false, null, null, 'Tricycle Driver', false, false, false, false, '2019-05-15', 'active', null),
  ('SA-2021-1183', 'Arnel', 'Rivera', 'Castillo', null, '1972-08-01', 'Male', 'Single', '#37 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1058', true, null, null, 'Nurse', false, false, false, true, '2023-09-15', 'active', null),
  ('SA-2018-1184', 'Juan', 'Tan', 'Castillo', null, '1991-10-25', 'Male', 'Widowed', '#37 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1058', false, '09724738711', null, 'Construction Worker', false, false, true, true, '2025-09-15', 'active', null),
  ('SA-2023-1185', 'Eduardo', 'Ocampo', 'Castillo', null, '1963-05-04', 'Male', 'Widowed', '#37 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1058', false, '09971140550', null, 'Farmer', true, false, false, false, '2018-07-15', 'active', null),
  ('SA-2016-1186', 'Mark', 'Soriano', 'Castillo', null, '1997-05-28', 'Male', 'Married', '#37 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1058', false, '09485212614', null, 'Construction Worker', false, false, false, true, '2025-07-15', 'active', null),
  ('SA-2015-1187', 'Lorna', 'Aguilar', 'Castillo', null, '2000-05-09', 'Female', 'Widowed', '#37 Narra Ave., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1058', false, '09980879355', null, 'Mechanic', false, false, false, true, '2024-03-15', 'active', null),
  ('SA-2015-1188', 'Lorna', 'Medina', 'Villanueva', null, '1952-02-07', 'Female', 'Married', '#22 Narra Ave., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1059', true, '09937651963', null, 'Retired', true, false, false, true, '2020-02-15', 'active', null),
  ('SA-2016-1189', 'Ernesto', 'Belen', 'Villanueva', null, '1997-12-05', 'Male', 'Married', '#22 Narra Ave., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1059', false, null, null, 'Tricycle Driver', false, false, false, true, '2024-01-15', 'active', null),
  ('SA-2024-1190', 'Ernesto', 'Tan', 'Pascual', null, '1991-03-01', 'Male', 'Single', '#78 Rizal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1060', true, '09888565973', null, 'Mechanic', false, true, false, true, '2018-01-15', 'active', null),
  ('SA-2017-1191', 'Ramon', 'Cruz', 'Pascual', null, '2007-06-15', 'Male', 'Single', '#78 Rizal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1060', false, '09747515512', null, 'Student', false, false, false, true, '2023-08-15', 'active', null),
  ('SA-2019-1192', 'Joy', 'Belen', 'Pascual', null, '2007-09-24', 'Female', 'Single', '#78 Rizal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1060', false, '09994021079', null, 'Student', false, false, false, true, '2024-12-15', 'active', null),
  ('SA-2016-1193', 'Ernesto', 'Macaraeg', 'Valdez', null, '1960-09-15', 'Male', 'Separated', '#9 Mabini St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1061', true, null, null, 'Retired', true, false, false, true, '2017-05-15', 'active', null),
  ('SA-2015-1194', 'Nicole', 'Lim', 'Valdez', null, '1958-03-20', 'Female', 'Married', '#9 Mabini St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1061', false, null, null, 'Retired', true, false, false, true, '2016-01-15', 'active', null),
  ('SA-2023-1195', 'Grace', 'Cruz', 'Valdez', null, '1977-09-14', 'Female', 'Married', '#9 Mabini St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1061', false, '09505924095', null, 'Student', false, false, false, true, '2022-06-15', 'active', null),
  ('SA-2023-1196', 'Gloria', 'Soriano', 'Valdez', null, '1996-10-28', 'Female', 'Single', '#9 Mabini St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1061', false, '09393225732', null, 'Construction Worker', false, false, true, true, '2016-10-15', 'active', null),
  ('SA-2021-1197', 'Paolo', 'Macaraeg', 'Valdez', null, '1974-08-06', 'Male', 'Married', '#9 Mabini St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1061', false, null, null, 'Construction Worker', false, false, false, true, '2025-12-15', 'active', null),
  ('SA-2023-1198', 'John Paul', 'Soriano', 'Perez', null, '1955-07-19', 'Male', 'Widowed', '#11 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1062', true, null, null, 'Retired', true, false, false, true, '2025-10-15', 'active', null),
  ('SA-2019-1199', 'Ernesto', 'Belen', 'Perez', null, '1968-05-11', 'Male', 'Married', '#11 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1062', false, '09661685387', null, 'Tricycle Driver', false, false, false, true, '2016-12-15', 'active', null),
  ('SA-2021-1200', 'Joy', 'Tan', 'Perez', null, '1957-11-18', 'Female', 'Widowed', '#11 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1062', false, null, null, 'Retired', true, false, false, true, '2019-07-15', 'active', null),
  ('SA-2021-1201', 'Noel', 'Medina', 'Perez', null, '1993-06-26', 'Male', 'Single', '#11 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1062', false, '09623541175', null, 'Vendor', false, false, false, true, '2020-12-15', 'active', null),
  ('SA-2017-1202', 'Paolo', 'Medina', 'Perez', null, '2004-07-12', 'Male', 'Separated', '#11 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1062', false, '09534921205', null, 'Student', false, false, true, true, '2025-11-15', 'active', null),
  ('SA-2021-1203', 'Noel', 'Lim', 'Pascual', null, '1953-04-02', 'Male', 'Widowed', '#81 Narra Ave., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1063', true, null, null, 'Retired', true, false, false, false, '2024-03-15', 'active', null),
  ('SA-2023-1204', 'Joshua', 'Medina', 'Pascual', null, '1986-03-26', 'Male', 'Married', '#81 Narra Ave., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1063', false, '09192974773', null, 'Housewife', false, false, false, true, '2019-06-15', 'active', null),
  ('SA-2015-1205', 'Camille', 'Belen', 'Pascual', null, '1954-01-13', 'Female', 'Married', '#81 Narra Ave., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1063', false, '09663840427', null, 'Retired', true, false, false, true, '2018-04-15', 'active', null),
  ('SA-2018-1206', 'Carlo', 'Tan', 'Pascual', null, '1955-12-01', 'Male', 'Married', '#81 Narra Ave., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1063', false, null, null, 'Retired', true, false, false, true, '2021-02-15', 'active', null),
  ('SA-2018-1207', 'Noel', 'Rivera', 'Pascual', null, '1981-03-28', 'Male', 'Widowed', '#81 Narra Ave., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1063', false, '09198295679', null, 'Farmer', false, false, false, true, '2019-10-15', 'active', null),
  ('SA-2024-1208', 'Jasmine', 'Rivera', 'Dela Cruz', null, '1973-01-12', 'Female', 'Married', '#49 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1064', true, '09874665599', null, 'Teacher', false, false, false, false, '2015-08-15', 'active', null),
  ('SA-2021-1209', 'Ernesto', 'Cruz', 'Dela Cruz', null, '2002-07-12', 'Male', 'Single', '#49 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1064', false, '09692980259', null, 'Call Center Agent', false, false, false, true, '2021-07-15', 'active', null),
  ('SA-2017-1210', 'Teresa', 'Rivera', 'Dela Cruz', null, '2001-11-08', 'Female', 'Married', '#49 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1064', false, '09364237090', null, 'Unemployed', false, true, false, true, '2022-08-15', 'active', null),
  ('SA-2017-1211', 'Ernesto', 'Belen', 'Dela Cruz', null, '1952-03-13', 'Male', 'Widowed', '#49 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1064', false, null, null, 'Retired', true, false, false, true, '2025-04-15', 'active', null),
  ('SA-2019-1212', 'Lorna', 'Ocampo', 'Aquino', null, '1950-11-10', 'Female', 'Widowed', '#1 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1065', true, null, null, 'Retired', true, false, false, true, '2018-07-15', 'active', null),
  ('SA-2018-1213', 'Nicole', 'Cruz', 'Aquino', null, '1957-03-11', 'Female', 'Separated', '#1 Rosal St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1065', false, null, null, 'Retired', true, false, false, true, '2018-07-15', 'active', null),
  ('SA-2024-1214', 'Ernesto', 'Aguilar', 'Mercado', null, '1949-05-26', 'Male', 'Married', '#81 Narra Ave., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1066', true, '09526513987', null, 'Retired', true, false, false, true, '2015-05-15', 'active', null),
  ('SA-2019-1215', 'Elena', 'Rivera', 'Mercado', null, '1991-06-17', 'Female', 'Married', '#81 Narra Ave., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1066', false, null, null, 'Sari-sari Store Owner', false, false, false, true, '2016-07-15', 'active', null),
  ('SA-2022-1216', 'Juan', 'Medina', 'Mercado', null, '1969-06-05', 'Male', 'Married', '#81 Narra Ave., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1066', false, '09550794493', null, 'Barangay Health Worker', false, false, true, true, '2017-02-15', 'active', null),
  ('SA-2017-1217', 'Mark', 'Belen', 'Santos', null, '1950-06-12', 'Male', 'Married', '#113 Camia St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1067', true, '09216237118', null, 'Retired', true, false, false, true, '2019-01-15', 'active', null),
  ('SA-2024-1218', 'Rolando', 'Macaraeg', 'Santos', null, '1996-08-15', 'Male', 'Separated', '#113 Camia St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1067', false, '09701696871', null, 'Tricycle Driver', false, true, false, true, '2017-04-15', 'active', null),
  ('SA-2023-1219', 'Grace', 'Rivera', 'Santos', null, '1976-02-06', 'Female', 'Single', '#113 Camia St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1067', false, '09178077038', null, 'Unemployed', false, false, false, false, '2015-06-15', 'active', null),
  ('SA-2018-1220', 'Joshua', 'Cruz', 'Santos', null, '1950-04-08', 'Male', 'Married', '#113 Camia St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1067', false, '09631515123', null, 'Retired', true, false, false, true, '2016-10-15', 'active', null),
  ('SA-2024-1221', 'Eduardo', 'Tan', 'Pascual', null, '1960-09-03', 'Male', 'Separated', '#13 Sampaguita St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1068', true, '09551213739', null, 'Retired', true, false, false, true, '2019-09-15', 'active', null),
  ('SA-2024-1222', 'Ana', 'Aguilar', 'Pascual', null, '1963-11-23', 'Female', 'Widowed', '#13 Sampaguita St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1068', false, '09957448119', null, 'Nurse', true, false, false, true, '2023-09-15', 'active', null),
  ('SA-2022-1223', 'Grace', 'Tan', 'Pascual', null, '1986-08-23', 'Female', 'Widowed', '#13 Sampaguita St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1068', false, '09391714067', null, 'Construction Worker', false, false, true, true, '2018-11-15', 'active', null),
  ('SA-2016-1224', 'Paolo', 'Cruz', 'Pascual', null, '1957-11-18', 'Male', 'Married', '#13 Sampaguita St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1068', false, '09953276529', null, 'Retired', true, false, true, false, '2022-11-15', 'active', null),
  ('SA-2017-1225', 'Joshua', 'Macaraeg', 'Navarro', null, '1975-06-15', 'Male', 'Separated', '#152 Bonifacio St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1069', true, '09788162871', null, 'Sari-sari Store Owner', false, false, false, true, '2018-11-15', 'deceased', null),
  ('SA-2018-1226', 'Benjie', 'Macaraeg', 'Villanueva', null, '1993-08-05', 'Male', 'Single', '#61 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1070', true, null, null, 'Student', false, false, false, true, '2025-02-15', 'active', null),
  ('SA-2018-1227', 'Cecilia', 'Belen', 'Salazar', null, '1986-05-22', 'Female', 'Married', '#149 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1071', true, '09212293316', null, 'Mechanic', false, false, false, false, '2016-12-15', 'active', null),
  ('SA-2021-1228', 'Jose', 'Belen', 'Salazar', null, '1999-10-28', 'Male', 'Married', '#149 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1071', false, '09298308033', null, 'Retired', false, false, false, true, '2016-12-15', 'active', null),
  ('SA-2025-1229', 'Carlo', 'Cruz', 'Garcia', null, '1957-12-15', 'Male', 'Married', '#117 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1072', true, '09297412060', null, 'Retired', true, false, false, true, '2016-02-15', 'deceased', null),
  ('SA-2023-1230', 'Camille', 'Lim', 'Garcia', null, '1978-04-16', 'Female', 'Separated', '#117 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1072', false, null, null, 'Farmer', false, false, false, true, '2022-09-15', 'active', null),
  ('SA-2021-1231', 'Rosa', 'Rivera', 'Garcia', null, '2000-06-04', 'Female', 'Married', '#117 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1072', false, '09665306610', null, 'Farmer', false, false, false, true, '2020-11-15', 'active', null),
  ('SA-2019-1232', 'Joy', 'Soriano', 'Garcia', null, '1952-11-03', 'Female', 'Married', '#117 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1072', false, '09267812747', null, 'Retired', true, false, true, true, '2015-12-15', 'active', null),
  ('SA-2017-1233', 'Ramon', 'Lim', 'Brion', null, '1954-04-09', 'Male', 'Married', '#90 Sampaguita St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1073', true, '09801924604', null, 'Retired', true, false, false, true, '2016-07-15', 'active', null),
  ('SA-2015-1234', 'Mark', 'Cruz', 'Navarro', null, '1993-12-14', 'Male', 'Widowed', '#13 Acacia St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1074', true, '09982405361', null, 'Mechanic', false, false, false, true, '2016-02-15', 'active', null),
  ('SA-2024-1235', 'Mark', 'Aguilar', 'Bautista', null, '1974-09-28', 'Male', 'Separated', '#153 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1075', true, '09760641860', null, 'Farmer', false, false, false, true, '2022-08-15', 'active', null),
  ('SA-2023-1236', 'Ricardo', 'Belen', 'Bautista', null, '1978-05-26', 'Male', 'Single', '#153 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1075', false, null, null, 'Retired', false, false, false, true, '2024-11-15', 'active', null),
  ('SA-2024-1237', 'Arnel', 'Macaraeg', 'Bautista', null, '1961-09-16', 'Male', 'Married', '#153 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1075', false, '09421785684', null, 'Retired', true, false, false, true, '2022-07-15', 'transferred', null),
  ('SA-2015-1238', 'Andrea', 'Cruz', 'Bautista', null, '1984-03-13', 'Female', 'Married', '#153 Mangga St., Purok 6', 'Purok 6 - Industrial Zone', 'HH-2025-1075', false, '09120146404', null, 'Retired', false, false, false, true, '2022-03-15', 'active', null),
  ('SA-2015-1239', 'Christian', 'Soriano', 'Valdez', null, '1982-07-27', 'Male', 'Single', '#120 Mangga St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1076', true, '09494721782', null, 'Farmer', false, false, false, false, '2015-09-15', 'active', null),
  ('SA-2020-1240', 'Kristine', 'Belen', 'Domingo', null, '1970-09-13', 'Female', 'Married', '#133 Narra Ave., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1077', true, null, null, 'Tricycle Driver', false, false, false, true, '2024-01-15', 'active', null),
  ('SA-2018-1241', 'Danilo', 'Medina', 'Santos', null, '1978-02-17', 'Male', 'Single', '#11 Sampaguita St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1078', true, '09416532941', null, 'Teacher', false, false, false, true, '2015-08-15', 'active', null),
  ('SA-2017-1242', 'Kristine', 'Cruz', 'Santos', null, '1974-05-04', 'Female', 'Single', '#11 Sampaguita St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1078', false, '09983564879', null, 'Unemployed', false, false, false, true, '2017-01-15', 'active', null),
  ('SA-2017-1243', 'Ramon', 'Soriano', 'Bautista', null, '1991-01-12', 'Male', 'Separated', '#91 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1079', true, '09865134293', null, 'Sari-sari Store Owner', false, false, false, false, '2022-11-15', 'active', null),
  ('SA-2022-1244', 'Ernesto', 'Rivera', 'Bautista', null, '1967-04-23', 'Male', 'Single', '#91 Sampaguita St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1079', false, '09894724392', null, 'Housewife', false, false, false, true, '2021-08-15', 'active', null),
  ('SA-2023-1245', 'Benjie', 'Aguilar', 'Aquino', null, '1961-04-25', 'Male', 'Married', '#125 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1080', true, '09735567691', null, 'Retired', true, false, false, true, '2025-02-15', 'active', null),
  ('SA-2023-1246', 'Divina', 'Belen', 'Aquino', null, '1969-11-12', 'Female', 'Married', '#125 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1080', false, '09619753747', null, 'Call Center Agent', false, false, false, true, '2023-01-15', 'deceased', null),
  ('SA-2024-1247', 'Noel', 'Aguilar', 'Aquino', null, '1995-01-19', 'Male', 'Married', '#125 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1080', false, null, null, 'Mechanic', false, false, false, false, '2015-08-15', 'active', null),
  ('SA-2018-1248', 'Arnel', 'Rivera', 'Aquino', null, '1982-08-24', 'Male', 'Widowed', '#125 Camia St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1080', false, '09201399709', null, 'Sari-sari Store Owner', false, false, false, true, '2018-01-15', 'active', null),
  ('SA-2024-1249', 'Ramon', 'Cruz', 'Bautista', null, '1969-01-19', 'Male', 'Married', '#88 Mabini St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1081', true, '09245293180', null, 'Barangay Health Worker', false, false, false, false, '2020-11-15', 'active', null),
  ('SA-2021-1250', 'Divina', 'Ocampo', 'Bautista', null, '1963-07-11', 'Female', 'Single', '#88 Mabini St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1081', false, '09163658587', null, 'Teacher', true, false, false, true, '2016-07-15', 'active', null),
  ('SA-2021-1251', 'Arnel', 'Aguilar', 'Perez', null, '1988-04-24', 'Male', 'Single', '#180 Rosal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1082', true, '09142107780', null, 'Vendor', false, false, false, true, '2024-10-15', 'active', null),
  ('SA-2017-1252', 'Christian', 'Medina', 'Perez', null, '1972-04-28', 'Male', 'Single', '#180 Rosal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1082', false, null, null, 'Barangay Health Worker', false, false, false, true, '2025-11-15', 'active', null),
  ('SA-2020-1253', 'Rosa', 'Ocampo', 'Perez', null, '1975-12-05', 'Female', 'Married', '#180 Rosal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1082', false, '09143513538', null, 'Mechanic', false, false, false, true, '2020-05-15', 'active', null),
  ('SA-2018-1254', 'John Paul', 'Medina', 'Perez', null, '1963-03-11', 'Male', 'Married', '#180 Rosal St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1082', false, null, null, 'Nurse', true, false, true, true, '2024-12-15', 'active', null),
  ('SA-2019-1255', 'Marites', 'Belen', 'Bautista', null, '1982-04-21', 'Female', 'Married', '#96 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1083', true, '09759770437', null, 'Nurse', false, false, false, true, '2015-10-15', 'active', null),
  ('SA-2015-1256', 'Kristine', 'Macaraeg', 'Aquino', null, '1969-10-17', 'Female', 'Widowed', '#21 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1084', true, null, null, 'Teacher', false, false, false, true, '2016-05-15', 'active', null),
  ('SA-2022-1257', 'Camille', 'Medina', 'Aquino', null, '1998-04-23', 'Female', 'Married', '#21 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1084', false, null, null, 'Farmer', false, false, false, true, '2024-11-15', 'active', null),
  ('SA-2018-1258', 'Liza', 'Lim', 'Aquino', null, '1990-08-05', 'Female', 'Married', '#21 Mabini St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1084', false, '09622651183', null, 'Barangay Health Worker', false, false, false, true, '2019-01-15', 'active', null),
  ('SA-2023-1259', 'Kristine', 'Lim', 'Castillo', null, '1994-02-04', 'Female', 'Widowed', '#157 Ilang-Ilang Lane, Purok 1', 'Purok 1 - Centro', 'HH-2025-1085', true, '09305180353', null, 'Student', false, false, false, true, '2024-03-15', 'active', null),
  ('SA-2021-1260', 'Maria', 'Lim', 'Ramos', null, '1950-09-05', 'Female', 'Married', '#34 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1086', true, '09285457735', null, 'Retired', true, false, false, true, '2020-04-15', 'active', null),
  ('SA-2023-1261', 'Vincent', 'Belen', 'Ramos', null, '1990-12-19', 'Male', 'Widowed', '#34 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1086', false, null, null, 'Unemployed', false, false, false, true, '2025-12-15', 'active', null),
  ('SA-2021-1262', 'Ramon', 'Cruz', 'Ramos', null, '1973-07-20', 'Male', 'Married', '#34 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1086', false, '09710907576', null, 'Mechanic', false, false, false, false, '2021-07-15', 'active', null),
  ('SA-2025-1263', 'Benjie', 'Medina', 'Ramos', null, '1963-12-11', 'Male', 'Married', '#34 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1086', false, '09655730746', null, 'Unemployed', true, false, false, true, '2021-11-15', 'active', null),
  ('SA-2024-1264', 'Rodel', 'Lim', 'Salazar', null, '1946-06-26', 'Male', 'Married', '#92 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1087', true, null, null, 'Retired', true, false, false, true, '2022-03-15', 'active', null),
  ('SA-2019-1265', 'Rodel', 'Aguilar', 'Salazar', null, '1954-08-01', 'Male', 'Widowed', '#92 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1087', false, '09225174368', null, 'Retired', true, false, false, true, '2016-05-15', 'active', null),
  ('SA-2015-1266', 'Rodel', 'Belen', 'Salazar', null, '1965-05-27', 'Male', 'Widowed', '#92 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1087', false, null, null, 'Sari-sari Store Owner', true, false, false, false, '2019-07-15', 'active', null),
  ('SA-2021-1267', 'Paolo', 'Medina', 'Salazar', null, '2001-05-24', 'Male', 'Widowed', '#92 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1087', false, '09149983415', null, 'Mechanic', false, false, false, false, '2023-05-15', 'active', null),
  ('SA-2020-1268', 'Rosa', 'Cruz', 'Aquino', null, '1978-09-04', 'Female', 'Single', '#56 Sampaguita St., Purok 3', 'Purok 3 - Bukidnon', 'HH-2025-1088', true, '09213932230', null, 'Teacher', false, false, false, true, '2022-10-15', 'active', null),
  ('SA-2025-1269', 'Elena', 'Aguilar', 'Navarro', null, '1989-05-15', 'Female', 'Married', '#49 Mabini St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1089', true, '09895180185', null, 'Retired', false, false, true, true, '2017-01-15', 'active', null),
  ('SA-2020-1270', 'Angelica', 'Rivera', 'Mendoza', null, '1949-05-19', 'Female', 'Single', '#85 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1090', true, '09128248462', null, 'Retired', true, false, false, true, '2017-03-15', 'active', null),
  ('SA-2023-1271', 'Juan', 'Rivera', 'Mendoza', null, '1977-11-18', 'Male', 'Separated', '#85 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1090', false, '09558989958', null, 'Vendor', false, false, false, true, '2019-07-15', 'active', null),
  ('SA-2024-1272', 'Joy', 'Ocampo', 'Mendoza', null, '1987-09-23', 'Female', 'Single', '#85 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1090', false, '09434134700', null, 'Vendor', false, false, false, true, '2018-08-15', 'active', null),
  ('SA-2022-1273', 'John Paul', 'Macaraeg', 'Mendoza', null, '1961-01-10', 'Male', 'Married', '#85 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1090', false, '09441481236', null, 'Retired', true, false, false, true, '2025-09-15', 'active', null),
  ('SA-2017-1274', 'Maria', 'Macaraeg', 'Mendoza', null, '1984-06-22', 'Female', 'Married', '#85 Mangga St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1090', false, null, null, 'Tricycle Driver', false, false, false, true, '2016-05-15', 'active', null),
  ('SA-2021-1275', 'Ernesto', 'Rivera', 'Valdez', null, '1960-06-23', 'Male', 'Married', '#136 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1091', true, '09384949820', null, 'Retired', true, false, false, true, '2016-04-15', 'active', null),
  ('SA-2015-1276', 'Gloria', 'Macaraeg', 'Valdez', null, '1974-09-19', 'Female', 'Widowed', '#136 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1091', false, null, null, 'Vendor', false, false, false, true, '2017-08-15', 'active', null),
  ('SA-2019-1277', 'Danilo', 'Cruz', 'Valdez', null, '1992-05-11', 'Male', 'Married', '#136 Rizal St., Purok 4', 'Purok 4 - Pag-asa', 'HH-2025-1091', false, null, null, 'Nurse', false, false, false, true, '2021-06-15', 'active', null),
  ('SA-2022-1278', 'Vincent', 'Rivera', 'Garcia', null, '1979-12-15', 'Male', 'Married', '#85 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1092', true, '09436507819', null, 'Unemployed', false, false, false, true, '2016-11-15', 'active', null),
  ('SA-2015-1279', 'Kristine', 'Aguilar', 'Garcia', null, '1994-10-16', 'Female', 'Married', '#85 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1092', false, null, null, 'Farmer', false, false, false, true, '2019-04-15', 'active', null),
  ('SA-2024-1280', 'Arnel', 'Ocampo', 'Garcia', null, '1956-02-16', 'Male', 'Separated', '#85 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1092', false, '09637575192', null, 'Retired', true, true, false, true, '2018-09-15', 'active', null),
  ('SA-2017-1281', 'Rosa', 'Belen', 'Garcia', null, '1982-04-06', 'Female', 'Married', '#85 Bonifacio St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1092', false, null, null, 'Teacher', false, false, true, false, '2015-01-15', 'active', null),
  ('SA-2021-1282', 'Joshua', 'Cruz', 'Domingo', null, '1955-02-20', 'Male', 'Separated', '#6 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1093', true, null, null, 'Retired', true, false, false, true, '2024-12-15', 'active', null),
  ('SA-2018-1283', 'Carlo', 'Aguilar', 'Domingo', null, '1978-12-13', 'Male', 'Married', '#6 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1093', false, '09764778369', null, 'Unemployed', false, false, false, true, '2017-08-15', 'active', null),
  ('SA-2024-1284', 'Mark', 'Soriano', 'Domingo', null, '2002-03-28', 'Male', 'Separated', '#6 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1093', false, '09754843553', null, 'Mechanic', false, false, false, true, '2019-01-15', 'active', null),
  ('SA-2024-1285', 'Joy', 'Belen', 'Domingo', null, '1981-06-15', 'Female', 'Widowed', '#6 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1093', false, null, null, 'Teacher', false, false, false, true, '2015-05-15', 'active', null),
  ('SA-2016-1286', 'Rosa', 'Belen', 'Domingo', null, '1962-11-11', 'Female', 'Widowed', '#6 Rizal St., Purok 1', 'Purok 1 - Centro', 'HH-2025-1093', false, '09892538820', null, 'Student', true, false, false, true, '2022-04-15', 'active', null),
  ('SA-2017-1287', 'Jericho', 'Aguilar', 'Ramos', null, '1963-02-11', 'Male', 'Married', '#57 Bonifacio St., Purok 5', 'Purok 5 - San Roque', 'HH-2025-1094', true, '09591138194', null, 'Unemployed', true, false, false, true, '2023-04-15', 'active', null),
  ('SA-2016-1288', 'Andrea', 'Medina', 'Aquino', null, '1971-10-25', 'Female', 'Married', '#18 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1095', true, '09117917578', null, 'Housewife', false, false, false, true, '2016-06-15', 'active', null),
  ('SA-2024-1289', 'Kristine', 'Medina', 'Aquino', null, '1958-09-15', 'Female', 'Married', '#18 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1095', false, null, null, 'Retired', true, false, false, true, '2017-11-15', 'active', null),
  ('SA-2019-1290', 'Benjie', 'Lim', 'Aquino', null, '1991-10-01', 'Male', 'Married', '#18 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1095', false, null, null, 'Teacher', false, false, false, true, '2018-10-15', 'transferred', null),
  ('SA-2022-1291', 'Vincent', 'Soriano', 'Aquino', null, '1995-06-08', 'Male', 'Married', '#18 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1095', false, '09175390937', null, 'Retired', false, false, false, true, '2019-11-15', 'active', null),
  ('SA-2016-1292', 'Rowena', 'Cruz', 'Aquino', null, '1979-02-07', 'Female', 'Separated', '#18 Mabini St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1095', false, '09582962442', null, 'Construction Worker', false, false, true, true, '2018-12-15', 'transferred', null),
  ('SA-2023-1293', 'Christian', 'Aguilar', 'Garcia', null, '1954-07-21', 'Male', 'Single', '#148 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1096', true, '09289516355', null, 'Retired', true, false, false, true, '2019-03-15', 'active', null),
  ('SA-2022-1294', 'Joy', 'Soriano', 'Garcia', null, '1996-11-20', 'Female', 'Married', '#148 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1096', false, null, null, 'Housewife', false, false, false, false, '2017-12-15', 'active', null),
  ('SA-2021-1295', 'Ricardo', 'Rivera', 'Garcia', null, '1957-04-19', 'Male', 'Separated', '#148 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1096', false, null, null, 'Retired', true, false, false, true, '2015-09-15', 'active', null),
  ('SA-2017-1296', 'Grace', 'Cruz', 'Garcia', null, '1969-05-12', 'Female', 'Married', '#148 Acacia St., Purok 2', 'Purok 2 - Riverside', 'HH-2025-1096', false, '09911661792', null, 'Vendor', false, false, false, false, '2019-08-15', 'transferred', null),
  ('SA-2022-1297', 'Ana', 'Tan', 'Gonzales', null, '1988-10-04', 'Female', 'Married', '#95 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1097', true, '09971998927', null, 'OFW', false, false, false, false, '2024-09-15', 'active', null),
  ('SA-2023-1298', 'Christian', 'Lim', 'Gonzales', null, '1953-03-05', 'Male', 'Married', '#95 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1097', false, null, null, 'Retired', true, false, true, true, '2025-10-15', 'active', null),
  ('SA-2019-1299', 'Rolando', 'Belen', 'Gonzales', null, '1981-05-15', 'Male', 'Separated', '#95 Narra Ave., Purok 1', 'Purok 1 - Centro', 'HH-2025-1097', false, null, null, 'Student', false, false, false, true, '2016-08-15', 'active', null)
) as v(resident_number, first_name, middle_name, last_name, suffix, birth_date, gender, civil_status, address, purok,
  household_number, is_household_head, contact_number, email, occupation, is_senior, is_pwd, is_indigent, is_voter,
  registered_date, status, notes)
left join public.households h on h.household_number = v.household_number
where not exists (select 1 from public.residents r where r.resident_number = v.resident_number);

-- Each household's head
update public.households h set head_resident_id = r.id
from public.residents r
where r.household_id = h.id and r.is_household_head and h.head_resident_id is null;

-- New records staff add get numbers after these ones.
select setval('public.resident_seq', greatest(
  (select last_value from public.resident_seq),
  (select coalesce(max(split_part(resident_number, '-', 3)::int), 1) from public.residents where resident_number ~ '^SA-[0-9]{4}-[0-9]+$')));
select setval('public.household_seq', greatest(
  (select last_value from public.household_seq),
  (select coalesce(max(split_part(household_number, '-', 3)::int), 1) from public.households where household_number ~ '^HH-[0-9]{4}-[0-9]+$')));

-- ---------------------------------------------------------------------
-- TO REMOVE the demo residents later, run these two lines. They only delete the
-- demo records above. (If a demo resident already has requests in the database,
-- archive them in the app instead.)
-- ---------------------------------------------------------------------
-- delete from public.residents where resident_number in ('SA-2024-0012', 'SA-2024-0013', 'SA-2022-0198', 'SA-2023-0442', 'SA-2023-0511', 'SA-2021-0089', 'SA-2015-1000', 'SA-2022-1001', 'SA-2022-1002', 'SA-2017-1003', 'SA-2017-1004', 'SA-2015-1005', 'SA-2025-1006', 'SA-2019-1007', 'SA-2023-1008', 'SA-2021-1009', 'SA-2025-1010', 'SA-2023-1011', 'SA-2019-1012', 'SA-2022-1013', 'SA-2016-1014', 'SA-2025-1015', 'SA-2024-1016', 'SA-2018-1017', 'SA-2018-1018', 'SA-2022-1019', 'SA-2023-1020', 'SA-2019-1021', 'SA-2018-1022', 'SA-2015-1023', 'SA-2022-1024', 'SA-2015-1025', 'SA-2023-1026', 'SA-2019-1027', 'SA-2019-1028', 'SA-2025-1029', 'SA-2015-1030', 'SA-2021-1031', 'SA-2019-1032', 'SA-2022-1033', 'SA-2019-1034', 'SA-2023-1035', 'SA-2022-1036', 'SA-2021-1037', 'SA-2020-1038', 'SA-2020-1039', 'SA-2019-1040', 'SA-2019-1041', 'SA-2025-1042', 'SA-2017-1043', 'SA-2016-1044', 'SA-2023-1045', 'SA-2015-1046', 'SA-2019-1047', 'SA-2016-1048', 'SA-2017-1049', 'SA-2018-1050', 'SA-2021-1051', 'SA-2023-1052', 'SA-2022-1053', 'SA-2025-1054', 'SA-2020-1055', 'SA-2018-1056', 'SA-2024-1057', 'SA-2015-1058', 'SA-2019-1059', 'SA-2018-1060', 'SA-2019-1061', 'SA-2019-1062', 'SA-2025-1063', 'SA-2016-1064', 'SA-2024-1065', 'SA-2021-1066', 'SA-2015-1067', 'SA-2015-1068', 'SA-2015-1069', 'SA-2017-1070', 'SA-2020-1071', 'SA-2023-1072', 'SA-2023-1073', 'SA-2025-1074', 'SA-2024-1075', 'SA-2025-1076', 'SA-2022-1077', 'SA-2021-1078', 'SA-2023-1079', 'SA-2022-1080', 'SA-2025-1081', 'SA-2015-1082', 'SA-2024-1083', 'SA-2019-1084', 'SA-2017-1085', 'SA-2024-1086', 'SA-2024-1087', 'SA-2018-1088', 'SA-2023-1089', 'SA-2024-1090', 'SA-2025-1091', 'SA-2018-1092', 'SA-2020-1093', 'SA-2019-1094', 'SA-2021-1095', 'SA-2015-1096', 'SA-2021-1097', 'SA-2020-1098', 'SA-2023-1099', 'SA-2019-1100', 'SA-2025-1101', 'SA-2021-1102', 'SA-2024-1103', 'SA-2019-1104', 'SA-2023-1105', 'SA-2022-1106', 'SA-2018-1107', 'SA-2020-1108', 'SA-2016-1109', 'SA-2023-1110', 'SA-2024-1111', 'SA-2018-1112', 'SA-2019-1113', 'SA-2016-1114', 'SA-2018-1115', 'SA-2018-1116', 'SA-2019-1117', 'SA-2016-1118', 'SA-2020-1119', 'SA-2025-1120', 'SA-2017-1121', 'SA-2016-1122', 'SA-2017-1123', 'SA-2023-1124', 'SA-2017-1125', 'SA-2017-1126', 'SA-2023-1127', 'SA-2023-1128', 'SA-2016-1129', 'SA-2022-1130', 'SA-2024-1131', 'SA-2018-1132', 'SA-2024-1133', 'SA-2025-1134', 'SA-2024-1135', 'SA-2020-1136', 'SA-2019-1137', 'SA-2015-1138', 'SA-2017-1139', 'SA-2025-1140', 'SA-2025-1141', 'SA-2016-1142', 'SA-2025-1143', 'SA-2020-1144', 'SA-2022-1145', 'SA-2019-1146', 'SA-2015-1147', 'SA-2020-1148', 'SA-2023-1149', 'SA-2021-1150', 'SA-2024-1151', 'SA-2017-1152', 'SA-2021-1153', 'SA-2023-1154', 'SA-2015-1155', 'SA-2024-1156', 'SA-2020-1157', 'SA-2022-1158', 'SA-2025-1159', 'SA-2023-1160', 'SA-2025-1161', 'SA-2023-1162', 'SA-2018-1163', 'SA-2017-1164', 'SA-2024-1165', 'SA-2018-1166', 'SA-2015-1167', 'SA-2015-1168', 'SA-2022-1169', 'SA-2022-1170', 'SA-2022-1171', 'SA-2017-1172', 'SA-2016-1173', 'SA-2021-1174', 'SA-2021-1175', 'SA-2015-1176', 'SA-2016-1177', 'SA-2024-1178', 'SA-2025-1179', 'SA-2018-1180', 'SA-2020-1181', 'SA-2016-1182', 'SA-2021-1183', 'SA-2018-1184', 'SA-2023-1185', 'SA-2016-1186', 'SA-2015-1187', 'SA-2015-1188', 'SA-2016-1189', 'SA-2024-1190', 'SA-2017-1191', 'SA-2019-1192', 'SA-2016-1193', 'SA-2015-1194', 'SA-2023-1195', 'SA-2023-1196', 'SA-2021-1197', 'SA-2023-1198', 'SA-2019-1199', 'SA-2021-1200', 'SA-2021-1201', 'SA-2017-1202', 'SA-2021-1203', 'SA-2023-1204', 'SA-2015-1205', 'SA-2018-1206', 'SA-2018-1207', 'SA-2024-1208', 'SA-2021-1209', 'SA-2017-1210', 'SA-2017-1211', 'SA-2019-1212', 'SA-2018-1213', 'SA-2024-1214', 'SA-2019-1215', 'SA-2022-1216', 'SA-2017-1217', 'SA-2024-1218', 'SA-2023-1219', 'SA-2018-1220', 'SA-2024-1221', 'SA-2024-1222', 'SA-2022-1223', 'SA-2016-1224', 'SA-2017-1225', 'SA-2018-1226', 'SA-2018-1227', 'SA-2021-1228', 'SA-2025-1229', 'SA-2023-1230', 'SA-2021-1231', 'SA-2019-1232', 'SA-2017-1233', 'SA-2015-1234', 'SA-2024-1235', 'SA-2023-1236', 'SA-2024-1237', 'SA-2015-1238', 'SA-2015-1239', 'SA-2020-1240', 'SA-2018-1241', 'SA-2017-1242', 'SA-2017-1243', 'SA-2022-1244', 'SA-2023-1245', 'SA-2023-1246', 'SA-2024-1247', 'SA-2018-1248', 'SA-2024-1249', 'SA-2021-1250', 'SA-2021-1251', 'SA-2017-1252', 'SA-2020-1253', 'SA-2018-1254', 'SA-2019-1255', 'SA-2015-1256', 'SA-2022-1257', 'SA-2018-1258', 'SA-2023-1259', 'SA-2021-1260', 'SA-2023-1261', 'SA-2021-1262', 'SA-2025-1263', 'SA-2024-1264', 'SA-2019-1265', 'SA-2015-1266', 'SA-2021-1267', 'SA-2020-1268', 'SA-2025-1269', 'SA-2020-1270', 'SA-2023-1271', 'SA-2024-1272', 'SA-2022-1273', 'SA-2017-1274', 'SA-2021-1275', 'SA-2015-1276', 'SA-2019-1277', 'SA-2022-1278', 'SA-2015-1279', 'SA-2024-1280', 'SA-2017-1281', 'SA-2021-1282', 'SA-2018-1283', 'SA-2024-1284', 'SA-2024-1285', 'SA-2016-1286', 'SA-2017-1287', 'SA-2016-1288', 'SA-2024-1289', 'SA-2019-1290', 'SA-2022-1291', 'SA-2016-1292', 'SA-2023-1293', 'SA-2022-1294', 'SA-2021-1295', 'SA-2017-1296', 'SA-2022-1297', 'SA-2023-1298', 'SA-2019-1299');
-- delete from public.households where household_number in ('HH-2024-0042', 'HH-2024-0018', 'HH-2024-0087', 'HH-2024-0104', 'HH-2024-0033', 'HH-2025-1001', 'HH-2025-1002', 'HH-2025-1003', 'HH-2025-1004', 'HH-2025-1005', 'HH-2025-1006', 'HH-2025-1007', 'HH-2025-1008', 'HH-2025-1009', 'HH-2025-1010', 'HH-2025-1011', 'HH-2025-1012', 'HH-2025-1013', 'HH-2025-1014', 'HH-2025-1015', 'HH-2025-1016', 'HH-2025-1017', 'HH-2025-1018', 'HH-2025-1019', 'HH-2025-1020', 'HH-2025-1021', 'HH-2025-1022', 'HH-2025-1023', 'HH-2025-1024', 'HH-2025-1025', 'HH-2025-1026', 'HH-2025-1027', 'HH-2025-1028', 'HH-2025-1029', 'HH-2025-1030', 'HH-2025-1031', 'HH-2025-1032', 'HH-2025-1033', 'HH-2025-1034', 'HH-2025-1035', 'HH-2025-1036', 'HH-2025-1037', 'HH-2025-1038', 'HH-2025-1039', 'HH-2025-1040', 'HH-2025-1041', 'HH-2025-1042', 'HH-2025-1043', 'HH-2025-1044', 'HH-2025-1045', 'HH-2025-1046', 'HH-2025-1047', 'HH-2025-1048', 'HH-2025-1049', 'HH-2025-1050', 'HH-2025-1051', 'HH-2025-1052', 'HH-2025-1053', 'HH-2025-1054', 'HH-2025-1055', 'HH-2025-1056', 'HH-2025-1057', 'HH-2025-1058', 'HH-2025-1059', 'HH-2025-1060', 'HH-2025-1061', 'HH-2025-1062', 'HH-2025-1063', 'HH-2025-1064', 'HH-2025-1065', 'HH-2025-1066', 'HH-2025-1067', 'HH-2025-1068', 'HH-2025-1069', 'HH-2025-1070', 'HH-2025-1071', 'HH-2025-1072', 'HH-2025-1073', 'HH-2025-1074', 'HH-2025-1075', 'HH-2025-1076', 'HH-2025-1077', 'HH-2025-1078', 'HH-2025-1079', 'HH-2025-1080', 'HH-2025-1081', 'HH-2025-1082', 'HH-2025-1083', 'HH-2025-1084', 'HH-2025-1085', 'HH-2025-1086', 'HH-2025-1087', 'HH-2025-1088', 'HH-2025-1089', 'HH-2025-1090', 'HH-2025-1091', 'HH-2025-1092', 'HH-2025-1093', 'HH-2025-1094', 'HH-2025-1095', 'HH-2025-1096', 'HH-2025-1097');
