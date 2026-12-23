"""Regression tests. No network access or writes to the project."""
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import sync

class SyncTest(unittest.TestCase):
    def test_updates(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(sync,'ROOT',Path(tmp)), patch.object(sync,'CACHE',Path(tmp)/'.sync'):
            root=Path(tmp)
            ref=sync.SITE.parent
            for f in ['snapshot.json','reference.json']:
                (root/f).write_bytes((ref/f).read_bytes())
            existing=json.loads((root/'snapshot.json').read_text())['rows'][0]
            args=SimpleNamespace(raw=root,kml=root/'sample.kml',viewer=root/'view',allow_shrink=True,refresh=False,offline=False,base='https://example.org/project/')
            args.viewer.write_text('')
            def record(x,y,title):
                return f'<Placemark><name>{title}</name><description><![CDATA[фото<br>2026]]></description><Point><coordinates>{x},{y},0</coordinates></Point><ExtendedData><Data name="gx_media_links"><value>https://mymaps.usercontent.google.com/photo</value></Data></ExtendedData></Placemark>'
            a=record(existing['x'],existing['y'],'A')
            b=record(38,49,'B')
            def build(body):
                args.kml.write_text('<kml><Document><Folder><name>Обвали будинків</name>'+body+'</Folder></Document></kml>')
                sync.run(args)
                return json.loads((sync.CACHE/'state.json').read_text())['rows']
            for i,c in enumerate(['red','blue']):
                sync.Image.new('RGB',(12,12),c).save(root/f'{i}-0','PNG')
            first=build(a+b)
            self.assertEqual(first[0]['t'],'фото\n2026')
            red,blue=(root/'0-0').read_bytes(),(root/'1-0').read_bytes()
            (root/'0-0').write_bytes(blue)
            (root/'1-0').write_bytes(red)
            second=build(b+a)
            self.assertEqual(first,second[::-1])
            geo=json.loads((root/'_site/geo.js').read_text().split('=',1)[1])
            self.assertNotIn('poly',geo[0])
            self.assertEqual(geo[1]['legacy'],0)
            self.assertEqual(build(b),[first[1]])
            (root/'0-0').write_bytes(red)
            self.assertNotEqual(build(b)[0]['u'],first[1]['u'])
            last=(sync.CACHE/'state.json').read_bytes()
            with self.assertRaises(ValueError):build('')
            (root/'0-0').write_bytes(b'invalid')
            with self.assertRaises(OSError):build(b)
            self.assertEqual((sync.CACHE/'state.json').read_bytes(),last)
            self.assertIn('https://example.org/project/share.jpg',(root/'_site/index.html').read_text())
    def test_corrupt(self):
        with self.assertRaises(Exception):sync.parse(b'<kml><Document>')
        with self.assertRaises(ValueError):sync.parse(b'<html>login</html>')
if __name__=='__main__':
    unittest.main()
