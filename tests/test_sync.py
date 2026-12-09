import importlib.util, unittest, json, pathlib
spec=importlib.util.spec_from_file_location('sync',pathlib.Path(__file__).resolve().parents[1]/'scripts/sync.py')
sync=importlib.util.module_from_spec(spec);spec.loader.exec_module(sync)
class FeedTests(unittest.TestCase):
 def test_valid_date_and_future(self):
  self.assertEqual(len(sync.validate({'a':[{'title':'A','start':'12/9/26','time':'18:00','duration':'14d'},{'title':'B','start':'coming soon','time':'January'}]})),2)
 def test_invalid_feed_retains_previous(self):
  for raw in ({}, {'a':[]},{'a':{}},{'a':[{'title':'A','start':'13/9/26'}]},{'a':[{'title':'A','start':'12/9/26','duration':'oops'}]}):
   with self.assertRaises((ValueError,TypeError)):sync.validate(raw)
 def test_snapshot_complete(self):
  data=json.loads((sync.ROOT/'data/events.json').read_text())
  self.assertEqual(data['count'],len(data['events']))
  self.assertEqual(len({e['id'] for e in data['events']}),len(data['events']))
  for e in data['events']:
   for field in sync.FIELDS:
    if e.get(field):self.assertTrue(e['es'][field])
   self.assertEqual(len(e.get('link',[])),len(e['es']['link']))
if __name__=='__main__':unittest.main()
