"""Optional end-to-end verification of the notes shelf and session/audio deletion."""
import os, subprocess, time
from pathlib import Path
from urllib.request import build_opener, ProxyHandler
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
url='http://127.0.0.1:5198'
server=subprocess.Popen(['node','serve.mjs'],cwd=root,env={**os.environ,'PORT':'5198','GEMINI_API_KEY':'','GROQ_API_KEY':'','RECALL_PUBLIC_ORIGIN':''},stdout=subprocess.DEVNULL)
try:
 for _ in range(60):
  try:build_opener(ProxyHandler({})).open(url,timeout=.2);break
  except OSError:time.sleep(.1)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  context=b.new_context(permissions=['microphone']);p=context.new_page()
  errors=[];p.on('pageerror',lambda error:errors.append(str(error)))
  accept=True
  p.on('dialog',lambda dlg:dlg.accept() if accept else dlg.dismiss())
  button=lambda label:p.get_by_role('button',name=label,exact=True)
  p.goto(url);button('My notes').click();expect(p.locator('.shelf-row')).to_have_count(6)
  p.locator('.shelf-row').filter(has_text='Operating Systems').click()
  p.locator('.shelf-row').first.click();expect(p.locator('.shelf-preview')).to_contain_text('Operating System')
  href=p.get_by_role('link',name='Source PDF').get_attribute('href')
  resp=p.request.get(url+'/'+href.lstrip('./').split('#')[0]);assert resp.headers['content-type']=='application/pdf'
  accept=False;button('Delete note').click();expect(button('Practise this note')).to_be_visible();accept=True
  button('Practise this note').click();expect(p.locator('#notes')).to_contain_text('Operating System')
  button('Start recording').click();expect(button('Pause')).to_be_visible();p.wait_for_timeout(600);button('Stop').click()
  p.locator('#transcript').fill('An operating system manages hardware and memory.')
  button('Review comparison').click();button('Grade my recall').click();expect(p.locator('.score-grid')).to_be_visible()
  session_id=p.evaluate('JSON.parse(localStorage.getItem("recall-studio.v1.history"))[0].id')
  def audio_exists():
   return p.evaluate("""id=>new Promise((resolve,reject)=>{const req=indexedDB.open('recall-studio-audio',1);req.onsuccess=()=>{const db=req.result;const read=db.transaction('takes').objectStore('takes').get(id);read.onsuccess=()=>{resolve(!!read.result);db.close()};read.onerror=reject};req.onerror=reject})""",session_id)
  assert audio_exists();button('History & Calibration').click();expect(p.locator('.history-item')).to_have_count(1)
  accept=False;p.get_by_role('button',name='Delete session Operating system fundamentals').click();expect(p.locator('.history-item')).to_have_count(1)
  accept=True;p.get_by_role('button',name='Delete session Operating system fundamentals').click();expect(p.locator('.empty-history')).to_be_visible();assert not audio_exists()
  button('Close dialog').click();button('Dashboard').click();expect(p.get_by_role('dialog')).to_contain_text('Complete your first recall')
  button('Close dialog').click();button('My notes').click();p.locator('.shelf-row').filter(has_text='Operating Systems').click()
  p.locator('.shelf-row').first.click();button('Delete note').click();expect(p.locator('.shelf-row')).to_have_count(10)
  button('Delete subject notes').click();expect(p.locator('.shelf-row')).to_have_count(5)
  button('Add note').click();p.get_by_label('Subject',exact=True).fill('My course');p.get_by_label('Note title').fill('Class notes');p.get_by_label('Notes',exact=True).fill('Test practice content');button('Save note').click()
  expect(p.locator('.shelf-preview')).to_have_text('Test practice content')
  p.reload();button('My notes').click();expect(p.locator('.shelf-row')).to_have_count(6)
  assert not p.locator('.shelf-row').filter(has_text='Operating Systems').count()
  p.locator('.shelf-row').filter(has_text='My course').click();p.locator('.shelf-row').first.click();button('Delete note').click()
  expect(p.locator('.shelf-row')).to_have_count(5)
  p.set_viewport_size({'width':375,'height':812});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  b.close();print('PASS six subjects, read and practise, saved audio deletion, cancellation, dashboard, custom and course note deletion, reload and mobile layout.')
finally:server.terminate();server.wait()
