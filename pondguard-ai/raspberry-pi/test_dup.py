import urllib.request, json, time

time.sleep(2)
url = 'http://127.0.0.1:8000/api/readings'
data = json.dumps({
    'id': 'dup-test-999',
    'device_id': 'PG-DEV-8F2A109B',
    'timestamp': '2026-10-19T19:00:00Z',
    'do_mg_l': 5.5,
    'ph': 7.2,
    'ammonia_mg_l': 0.03,
    'ammonia_type': 'TAN',
    'is_simulated': True
}).encode()

for i in range(1, 4):
    try:
        req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'}, method='POST')
        resp = urllib.request.urlopen(req)
        body = json.loads(resp.read())
        print(f'POST {i}: HTTP {resp.status} | dedup={body.get("deduplicated", False)} | msg={body.get("message", body.get("overall_condition","ok"))}')
    except urllib.error.HTTPError as e:
        print(f'POST {i}: ERROR {e.code} - {e.read().decode()}')
    except Exception as ex:
        print(f'POST {i}: EXCEPTION - {ex}')
