-- Pre-provisioned device registry seeds (PostgreSQL / Supabase compatible)
INSERT INTO public.devices (device_id, hardware_version, firmware_version, claim_status, claim_token_hash, status) 
VALUES 
    ('PG-DEV-3DCB6697', 'ESP32-V1.2', '1.0.4', 'UNCLAIMED', 'ca06e8b34b9f73c92aca1a56982454c7e403ac3bedc3ebccde12976b048b81fe', 'AWAITING_SETUP'),
    ('PG-DEV-4C557E26', 'ESP32-V1.2', '1.0.4', 'UNCLAIMED', 'eada7dbac07a5292de305ea883425fb5b16cbc08848546a6e197f7445c5582ed', 'AWAITING_SETUP')
ON CONFLICT (device_id) DO NOTHING;
