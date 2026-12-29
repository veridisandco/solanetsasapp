-- Invented test data only. No real person, company, hotel or figure.
-- Ids: 1… people, 2… companies, 3… buildings and land, 4… businesses.

insert into public.entities (id, entity_type, name, first_name, family_branch, country) values
  ('10000000-0000-0000-0000-000000000001', 'person', 'Tilleul', 'Alice',  'Nord', 'FR'),
  ('10000000-0000-0000-0000-000000000002', 'person', 'Tilleul', 'Bruno',  'Nord', 'FR'),
  ('10000000-0000-0000-0000-000000000003', 'person', 'Tilleul', 'Chloé',  'Nord', 'FR'),
  ('10000000-0000-0000-0000-000000000004', 'person', 'Tilleul', 'David',  'Nord', 'FR'),
  ('10000000-0000-0000-0000-000000000005', 'person', 'Tilleul', 'Emma',   'Sud',  'FR'),
  ('10000000-0000-0000-0000-000000000006', 'person', 'Tilleul', 'Fabien', 'Sud',  'FR'),
  ('10000000-0000-0000-0000-000000000007', 'person', 'Tilleul', 'Gaëlle', 'Sud',  'FR'),
  ('10000000-0000-0000-0000-000000000008', 'person', 'Tilleul', 'Hugo',   'Sud',  'FR');

insert into public.entities (id, entity_type, name, legal_form, country, total_shares, family_branch, is_restricted) values
  ('20000000-0000-0000-0000-000000000001', 'company', 'Tilleul Holding',       'SAS', 'FR', 10000, null, false),
  ('20000000-0000-0000-0000-000000000002', 'company', 'Tilleul Hôtels',        'SAS', 'FR', 5000,  null, false),
  ('20000000-0000-0000-0000-000000000003', 'company', 'Tilleul Patrimoine',    'SCI', 'FR', 1000,  null, false),
  ('20000000-0000-0000-0000-000000000004', 'company', 'Tilleul Invest',        'SAS', 'FR', 2000,  null, false),
  ('20000000-0000-0000-0000-000000000005', 'company', 'Azur Gestion Fictive',  'SAS', 'FR', 1000,  null, false),
  ('20000000-0000-0000-0000-000000000006', 'company', 'Exploitation du Port',  'SNC', 'FR', 100,   null, false),
  ('20000000-0000-0000-0000-000000000007', 'company', 'Exploitation du Lac',   'SAS', 'FR', 500,   null, false),
  ('20000000-0000-0000-0000-000000000008', 'company', 'Exploitation de la Gare', 'SAS', 'FR', null, null, false),
  ('20000000-0000-0000-0000-000000000009', 'company', 'Holding Privée du Sud', 'SAS', 'FR', 1000,  'Sud', true),
  ('20000000-0000-0000-0000-000000000010', 'company', 'Partenaire Imaginaire', 'SAS', 'FR', null,  null, false);

insert into public.share_ownerships (owner_entity_id, company_id, right_type, number_of_shares, ownership_pct, amount_invested, confidence) values
  -- Main holding: 100 % on each right, with a usufruct / bare ownership split
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'full_ownership', 3000, null, 300000, 'confirmed'),
  ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'usufruct',       2000, null, null,   'confirmed'),
  ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'bare_ownership', 2000, null, null,   'confirmed'),
  ('10000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', 'full_ownership', 2500, null, 250000, 'confirmed'),
  ('10000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000001', 'full_ownership', 1000, null, 100000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000001', 'full_ownership', 1500, null, 150000, 'confirmed'),
  -- Restricted holding of the Sud branch
  ('10000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000009', 'full_ownership', 600,  null, 60000,  'confirmed'),
  ('10000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000009', 'full_ownership', 400,  null, 40000,  'confirmed'),
  -- Level 2
  ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'full_ownership', 4000, null, 800000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000002', 'full_ownership', 1000, null, 200000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'full_ownership', 900,  null, 450000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000005', 'full_ownership', 700,  null, 70000,  'assumed'),
  -- Level 3, with Patrimoine and Invest holding each other
  ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', 'full_ownership', 1000, null, 500000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000004', 'full_ownership', 600,  null, 300000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004', 'full_ownership', 400,  null, 200000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000003', 'full_ownership', 100,  null, 50000,  'confirmed'),
  -- Level 4
  ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000006', 'full_ownership', 60,   null, 60000,  'confirmed'),
  ('20000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000006', 'full_ownership', 40,   null, 40000,  'confirmed'),
  ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000007', 'full_ownership', 250,  null, 125000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000007', 'full_ownership', 250,  null, 125000, 'confirmed'),
  ('20000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000008', 'full_ownership', null, 35,   35000,  'assumed'),
  ('20000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000008', 'full_ownership', null, null, null,   'unknown');

-- A closed row: Tilleul Hôtels held 40 shares of the Gestion company until 2024.
insert into public.share_ownerships (owner_entity_id, company_id, number_of_shares, start_date, end_date, confidence) values
  ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000005', 40, '2020-01-01', '2024-12-31', 'confirmed');

insert into public.real_assets (id, name, real_asset_type, city, country, latitude, longitude) values
  ('30000000-0000-0000-0000-000000000001', 'Immeuble du Port',      'hotel',       'Marseille',  'FR', 43.2951, 5.3740),
  ('30000000-0000-0000-0000-000000000002', 'Annexe du Port',        'hotel',       'Marseille',  'FR', 43.2962, 5.3761),
  ('30000000-0000-0000-0000-000000000003', 'Immeuble du Lac',       'hotel',       'Annecy',     'FR', 45.8992, 6.1294),
  ('30000000-0000-0000-0000-000000000004', 'Immeuble de la Gare',   'hotel',       'Lille',      'FR', 50.6366, 3.0708),
  ('30000000-0000-0000-0000-000000000005', 'Immeuble des Vignes',   'hotel',       'Bordeaux',   'FR', 44.8378, -0.5792),
  ('30000000-0000-0000-0000-000000000006', 'Chantier des Cimes',    'hotel',       'Zermatt',    'CH', 46.0207, 7.7491),
  ('30000000-0000-0000-0000-000000000007', 'Mas du Sud',            'hotel',       'Nîmes',      'FR', 43.8367, 4.3601),
  ('30000000-0000-0000-0000-000000000008', 'Forêt des Tilleuls',    'forest',      'Limoges',    'FR', 45.8336, 1.2611),
  ('30000000-0000-0000-0000-000000000009', 'Résidence des Tilleuls','residential', 'Lyon',       'FR', 45.7640, 4.8357);

insert into public.business_assets (id, name, business_type, country) values
  ('40000000-0000-0000-0000-000000000001', 'Hôtel du Port',      'hotel',      'FR'),
  ('40000000-0000-0000-0000-000000000002', 'Hôtel du Lac',       'hotel',      'FR'),
  ('40000000-0000-0000-0000-000000000003', 'Hôtel de la Gare',   'hotel',      'FR'),
  ('40000000-0000-0000-0000-000000000004', 'Hôtel des Vignes',   'hotel',      'FR'),
  ('40000000-0000-0000-0000-000000000005', 'Hôtel des Cimes',    'hotel',      'CH'),
  ('40000000-0000-0000-0000-000000000006', 'Hôtel du Mas',       'hotel',      'FR'),
  ('40000000-0000-0000-0000-000000000007', 'Restaurant du Lac',  'restaurant', 'FR');

insert into public.asset_ownerships (owner_entity_id, real_asset_id, business_asset_id, right_type, ownership_pct, confidence) values
  ('20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000002', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000003', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000006', null, 'full_ownership', 100, 'assumed'),
  ('20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000008', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000009', null, 'bare_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000009', null, 'usufruct',       100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000006', null, '40000000-0000-0000-0000-000000000001', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000007', null, '40000000-0000-0000-0000-000000000002', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000008', null, '40000000-0000-0000-0000-000000000003', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000004', null, '40000000-0000-0000-0000-000000000005', 'full_ownership', 100, 'assumed'),
  ('20000000-0000-0000-0000-000000000009', null, '40000000-0000-0000-0000-000000000006', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000002', null, '40000000-0000-0000-0000-000000000007', 'full_ownership', 100, 'confirmed');
-- Deliberately without owner: the Gare and Vignes buildings, the Vignes business,
-- and the Mas building (which must follow its business and stay restricted).

insert into public.business_locations (business_asset_id, real_asset_id, is_main, use_description) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', true,  'Bâtiment principal'),
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', false, 'Annexe'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', true,  null),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000004', true,  null),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000005', true,  null),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000006', true,  null),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000007', true,  null),
  ('40000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000003', true,  'Rez-de-chaussée');

insert into public.hotel_details (business_asset_id, brand, rooms, stars, status, manager_entity_id) values
  ('40000000-0000-0000-0000-000000000001', 'Marque Fictive', 80,   4,    'operating',   '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000002', null,             45,   4,    'operating',   '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000003', 'Marque Fictive', 110,  3,    'operating',   '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000004', null,             null, null, 'operating',   null),
  ('40000000-0000-0000-0000-000000000005', null,             60,   5,    'development', null),
  ('40000000-0000-0000-0000-000000000006', null,             20,   4,    'operating',   '20000000-0000-0000-0000-000000000009');

insert into public.leases (lease_type, landlord_entity_id, tenant_entity_id, real_asset_id, business_asset_id, annual_rent, start_date) values
  ('commercial_lease', '20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000001', null, 240000, '2021-01-01'),
  ('management_lease', '20000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000005', null, '40000000-0000-0000-0000-000000000003', 90000, '2022-01-01');

insert into public.financials (entity_id, business_asset_id, fiscal_year, currency, revenue, ebitda, net_result, equity, total_assets, debt, dividends) values
  ('20000000-0000-0000-0000-000000000001', null, 2024, 'EUR', 100000,  40000,  210000, 5000000, 6000000, 800000,  100000),
  ('20000000-0000-0000-0000-000000000001', null, 2025, 'EUR', 110000,  45000,  230000, 5130000, 6100000, 750000,  120000),
  ('20000000-0000-0000-0000-000000000009', null, 2024, 'EUR', 50000,   10000,  60000,  900000,  1000000, 90000,   20000),
  ('20000000-0000-0000-0000-000000000009', null, 2025, 'EUR', 55000,   12000,  65000,  945000,  1050000, 80000,   25000),
  (null, '40000000-0000-0000-0000-000000000001', 2024, 'EUR', 3000000, 900000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000001', 2025, 'EUR', 3200000, 960000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000002', 2024, 'EUR', 1800000, 500000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000002', 2025, 'EUR', 1900000, 520000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000003', 2024, 'EUR', 2400000, 610000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000003', 2025, 'EUR', 2500000, 640000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000006', 2024, 'EUR', 700000,  150000, null, null, null, null, null),
  (null, '40000000-0000-0000-0000-000000000006', 2025, 'EUR', 750000,  170000, null, null, null, null, null);

insert into public.valuations (company_id, real_asset_id, business_asset_id, valuation_type, amount, currency, as_of_date) values
  ('20000000-0000-0000-0000-000000000001', null, null, 'book',      5130000,  'EUR', '2025-12-31'),
  ('20000000-0000-0000-0000-000000000001', null, null, 'estimated', 9000000,  'EUR', '2025-12-31'),
  ('20000000-0000-0000-0000-000000000009', null, null, 'estimated', 1500000,  'EUR', '2025-12-31'),
  (null, '30000000-0000-0000-0000-000000000001', null, 'estimated', 6000000,  'EUR', '2025-12-31'),
  (null, '30000000-0000-0000-0000-000000000006', null, 'estimated', 4000000,  'CHF', '2025-12-31'),
  (null, '30000000-0000-0000-0000-000000000008', null, 'book',      400000,   'EUR', '2025-12-31'),
  (null, null, '40000000-0000-0000-0000-000000000001', 'estimated', 3500000,  'EUR', '2025-12-31');

insert into public.documents (title, document_type, year, entity_id) values
  ('Rapport AG fictif',        'ag_report', 2025, '20000000-0000-0000-0000-000000000001'),
  ('Comptes fictifs du Sud',   'accounts',  2025, '20000000-0000-0000-0000-000000000009');

-- example.com can never receive mail; replace with real addresses only in Supabase.
insert into public.users (email, role, entity_id) values
  ('admin@example.com',       'admin',  null),
  ('famille.nord@example.com', 'family', '10000000-0000-0000-0000-000000000001'),
  ('famille.sud@example.com',  'family', '10000000-0000-0000-0000-000000000005');

-- Management only: seven hotels run by Azur Gestion Fictive, whose murs and fonds
-- belong to outside companies with no link to the family.
insert into public.entities (id, entity_type, name, legal_form, country) values
  ('20000000-0000-0000-0000-000000000011', 'company', 'Foncière Imaginaire', 'SCI', 'FR'),
  ('20000000-0000-0000-0000-000000000012', 'company', 'Hôtelière Inventée',  'SAS', 'FR'),
  ('20000000-0000-0000-0000-000000000013', 'company', 'Investisseur Fictif', 'SAS', 'FR');

insert into public.real_assets (id, name, real_asset_type, city, country, latitude, longitude) values
  ('30000000-0000-0000-0000-000000000010', 'Immeuble du Canal',      'hotel', 'Toulouse',   'FR', 43.6045, 1.4440),
  ('30000000-0000-0000-0000-000000000011', 'Immeuble de la Loire',   'hotel', 'Nantes',     'FR', 47.2184, -1.5536),
  ('30000000-0000-0000-0000-000000000012', 'Immeuble du Marché',     'hotel', 'Strasbourg', 'FR', 48.5734, 7.7521),
  ('30000000-0000-0000-0000-000000000013', 'Immeuble de la Plage',   'hotel', 'Biarritz',   'FR', 43.4832, -1.5586),
  ('30000000-0000-0000-0000-000000000014', 'Immeuble du Parc',       'hotel', 'Rennes',     'FR', 48.1173, -1.6778),
  ('30000000-0000-0000-0000-000000000015', 'Immeuble des Remparts',  'hotel', 'Dijon',      'FR', 47.3220, 5.0415),
  ('30000000-0000-0000-0000-000000000016', 'Immeuble de la Falaise', 'hotel', 'Le Havre',   'FR', 49.4944, 0.1079);

insert into public.business_assets (id, name, business_type, country) values
  ('40000000-0000-0000-0000-000000000008', 'Hôtel du Canal',      'hotel', 'FR'),
  ('40000000-0000-0000-0000-000000000009', 'Hôtel de la Loire',   'hotel', 'FR'),
  ('40000000-0000-0000-0000-000000000010', 'Hôtel du Marché',     'hotel', 'FR'),
  ('40000000-0000-0000-0000-000000000011', 'Hôtel de la Plage',   'hotel', 'FR'),
  ('40000000-0000-0000-0000-000000000012', 'Hôtel du Parc',       'hotel', 'FR'),
  ('40000000-0000-0000-0000-000000000013', 'Hôtel des Remparts',  'hotel', 'FR'),
  ('40000000-0000-0000-0000-000000000014', 'Hôtel de la Falaise', 'hotel', 'FR');

-- Four have one owner for both, three have a different owner for each.
insert into public.asset_ownerships (owner_entity_id, real_asset_id, business_asset_id, right_type, ownership_pct, confidence) values
  ('20000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000010', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000011', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000012', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000013', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000014', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000015', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000016', null, 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000012', null, '40000000-0000-0000-0000-000000000008', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000012', null, '40000000-0000-0000-0000-000000000009', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000013', null, '40000000-0000-0000-0000-000000000010', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000013', null, '40000000-0000-0000-0000-000000000011', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000012', null, '40000000-0000-0000-0000-000000000012', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000012', null, '40000000-0000-0000-0000-000000000013', 'full_ownership', 100, 'confirmed'),
  ('20000000-0000-0000-0000-000000000013', null, '40000000-0000-0000-0000-000000000014', 'full_ownership', 100, 'confirmed');

insert into public.business_locations (business_asset_id, real_asset_id, is_main) values
  ('40000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000010', true),
  ('40000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000011', true),
  ('40000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000012', true),
  ('40000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000013', true),
  ('40000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000014', true),
  ('40000000-0000-0000-0000-000000000013', '30000000-0000-0000-0000-000000000015', true),
  ('40000000-0000-0000-0000-000000000014', '30000000-0000-0000-0000-000000000016', true);

insert into public.hotel_details (business_asset_id, brand, rooms, stars, manager_entity_id) values
  ('40000000-0000-0000-0000-000000000008', 'Marque Fictive', 95,  4, '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000009', 'Marque Fictive', 120, 3, '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000010', null,             58,  4, '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000011', null,             72,  4, '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000012', 'Marque Fictive', 88,  3, '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000013', null,             40,  3, '20000000-0000-0000-0000-000000000005'),
  ('40000000-0000-0000-0000-000000000014', null,             64,  4, '20000000-0000-0000-0000-000000000005');

-- The holdings of interest: what they own, directly or not, has a full pin on the map.
update public.entities set is_main_holding = true
where id in ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000009');
