import subprocess,os,json,time,sys,urllib.request
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
root=Path(__file__).resolve().parents[1]
server=subprocess.Popen(['node','serve.mjs'],cwd=root,env={**os.environ,'PORT':'5188','GEMINI_API_KEY':'','GROQ_API_KEY':'','RECALL_PUBLIC_ORIGIN':''},stdout=subprocess.DEVNULL)
base='http://127.0.0.1:5188'
notes='A queue serves items in arrival order.'
template=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {reviewFixture} from "./tests/fixtures.js";console.log(JSON.stringify(reviewFixture("QUOTE")))'],cwd=root,text=True))
try:
 for i in range(50):
  try:urllib.request.build_opener(urllib.request.ProxyHandler({})).open(base);break
  except Exception:time.sleep(.1)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
  ctx=browser.new_context(permissions=['microphone'],viewport={'width':1280,'height':920});page=ctx.new_page()
  errors=[]; page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(6000)
  page.on('dialog',lambda d:d.accept())
  button=lambda n:page.get_by_role('button',name=n,exact=True)
  page.goto(base);expect(page.locator('#notes')).to_have_value('')
  page.locator('#topic').fill('Queues');page.locator('#notes').fill(notes)
  button('Start recording').click();expect(button('Pause')).to_be_visible();page.wait_for_timeout(450)
  button('Pause').click();button('Resume').click();page.wait_for_timeout(420);button('Stop').click()
  expect(page.locator('#transcript')).to_be_visible();page.locator('#transcript').fill(notes)
  button('Review comparison').click();button('Grade my recall').click();expect(page.locator('.score-grid')).to_be_visible()
  expect(button('Start viva')).to_be_disabled();button('Save calibration').click()
  page.reload();button('History & Calibration').click();page.locator('.history-item').first.click()
  expect(button('Play recording')).to_be_enabled();button('Play recording').click();expect(button('Pause playback')).to_be_visible()
  calls=[]
  def mock(route):
   req=route.request
   headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,GET,OPTIONS'}
   if req.method=='OPTIONS':route.fulfill(status=204,headers=headers);return
   if req.method=='GET':route.fulfill(headers=headers,content_type='application/json',body='{}');return
   body=req.post_data_json;system=body['messages'][0]['content'];v=json.loads(body['messages'][1]['content'])
   if 'Assess each indexed' in system:
    task='evaluate';speech=v['transcript'];r=json.loads(json.dumps(template).replace('QUOTE',speech));r['concepts'][0]['status']='partial';r['claims'][0]['status']='review'
   elif 'Ask exactly one' in system:
    task='question';r={'question':'Trace the arrival order for group '+str(len(calls))+'.','type':'Scenario'}
   elif 'latest answer' in system:
    task='answer';correct='first' in v['answer'];r={'verdict':'correct' if correct else 'incorrect','quote':v['answer'],'comment':'Check the order.','hint':'' if correct else 'Which item arrived earlier?'}
   elif 'worked answer' in system:
    task='solution';r={'explanation':'Serve the first arrival.','example':'A then B.'}
   elif 'Teach only' in system:
    task='teach';r={'simple':'First arrival first.','analogy':'Think of a lunch line.','technical':'Enqueue then dequeue.','example':'A then B.','mistakes':['Do not reverse arrival order.'],'check':'Who leaves first?'}
   elif 'Diagnose jargon' in system:
    task='feynman';r={'issues':[],'rewrite':'First arrival leaves first.','challenge':'Explain it in your own words.'}
   elif 'Compare two actual' in system:
    task='compare';r={'changes':[{'before':v['before'],'after':v['after'],'judgment':'improved','why':'The new answer gives the ordering rule.'}],'next':'Try two arrivals.'}
   else: raise AssertionError(system[:90])
   calls.append(task);route.fulfill(headers=headers,content_type='application/json',body=json.dumps({'choices':[{'message':{'content':json.dumps(r)}}]}))
  page.route('https://api.groq.com/**',mock)
  page.get_by_role('button',name='API Keys · Offline free mode').click();page.locator('#key-groq').fill('mock-for-test');button('Save keys').click()
  button('New session').click();page.locator('#topic').fill('Queues');page.locator('#notes').fill(notes)
  page.get_by_label('Learning mode',exact=True).select_option('Interview')
  button('Type instead').click();page.locator('#transcript').fill('The last arrival leaves first.')
  button('Review comparison').click();button('Grade my recall').click();expect(page.locator('.coach')).to_contain_text('AI semantic evaluation')
  button('Start interview').click();expect(page.get_by_role('dialog')).to_contain_text('Question 1')
  page.get_by_label('Your answer',exact=True).fill('The last one.');button('Check answer').click()
  expect(page.get_by_role('dialog')).to_contain_text('Which item arrived earlier?');expect(page.get_by_role('dialog')).not_to_contain_text('Serve the first arrival.')
  page.get_by_label('Your answer',exact=True).fill('The first one.');button('Check retry').click()
  button('Reveal worked answer').click();expect(page.get_by_role('dialog')).to_contain_text('Serve the first arrival.')
  button('Next question').click();expect(page.get_by_role('dialog')).to_contain_text('Intermediate')
  button('Close dialog').click();button('Teach this weak concept').click();expect(page.locator('.coach')).to_contain_text('lunch line')
  button('Try understanding check').click();expect(page.get_by_role('dialog')).to_contain_text('Who leaves first?');button('Close dialog').click()
  button('Simplify my explanation').click();button('Hide rewrite & try again').click();expect(page.locator('.hidden-notes')).to_be_visible()
  button('Type instead').click();page.locator('#transcript').fill(notes);button('Review comparison').click();button('Grade my recall').click()
  button('Compare the wording with AI').click();expect(page.locator('.coach')).to_contain_text('AI comparison')
  button('Dashboard').click();expect(page.get_by_role('dialog')).to_contain_text('Revision schedule');button('Practise this concept').click()
  button('Generate revision question').click();expect(page.get_by_role('dialog')).to_contain_text('Question');button('Close dialog').click()
  page.set_viewport_size({'width':375,'height':820});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  assert set(calls)==set('evaluate question answer solution teach feynman compare'.split())
  print('PASS production ZIP, offline recording/grade/hand marks/history playback, AI interview, hint/retry/reveal, next difficulty, teaching, Feynman blind retry, two-attempt comparison, revision, mobile width. AI responses simulated.')
  browser.close()
finally:server.terminate();server.wait()
