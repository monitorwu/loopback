window.__ModuleLoader__.load({
  id:'dsh-loopback-wechat',
  factory:require=>{
    const React=require('react')
    const id='loopback-wechat', url='/loopback-wechat/', icon=location.protocol==='file:'?'assets/loop.png':url+'icon.png'
    const css=`
    :host{color-scheme:light;--ink:#3c2e20;--sub:#79644c;--brand:#955020;--paper:#fffcf3;--bg:#f9f1dc;--line:#e9dcbf;--pale:#f7e8c9;--hot:#9c4214;--sand:#ffe8be;--red:#b33022;color:var(--ink);font:14px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;letter-spacing:0;text-align:left}
    *{box-sizing:border-box}main,.drawer,.ball{-webkit-app-region:no-drag}button,input,select{font:inherit;color:inherit}button{cursor:pointer;background:transparent;border:0;padding:7px 12px;border-radius:9px;transition:background .16s}button:hover{background:var(--pale);color:var(--brand)}button:disabled{opacity:.5;cursor:wait}
    button.primary{background:var(--brand);color:white;font-weight:600}button.primary:hover{filter:brightness(1.12)}button.line,input:not([type=checkbox],[type=range]),select{border:1px solid var(--line);background:var(--paper);padding:8px 12px;border-radius:10px}button.line:hover{border-color:var(--brand)}button,input{accent-color:var(--brand)}input:not([type=checkbox]),select{width:100%;min-width:0}
    input[type=checkbox]{width:16px;height:16px;margin:0}b{font-weight:600}h1,h2,h3,p{margin:0}h1{font-size:18px;letter-spacing:.3px}h2{font-size:22px}h3{font-size:15px}small,.sub{font-size:12px;color:var(--sub)}
    main{height:100%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:var(--bg);container-type:inline-size}
    header,.row,.tools,nav,.person,.message,.task,.actions{display:flex;align-items:center;gap:10px}
    .between,header{justify-content:space-between}
    header{position:sticky;top:0;z-index:3;padding:16px 5%;background:var(--paper);border-bottom:1px solid var(--line);flex-wrap:wrap}
    .tools{flex-wrap:wrap}.home{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;color:var(--brand)}
    .home svg{width:16px;height:16px;flex:none}
    .avatar{width:38px;height:38px;flex-shrink:0;border-radius:11px;object-fit:cover}
    .wrap{width:min(90%,840px);margin:28px auto 120px}

    .question{margin:0 0 22px auto;background:var(--brand);color:white;width:fit-content;padding:11px 17px;border-radius:17px 4px 17px 17px}
    .person{margin-bottom:10px}.person .avatar{width:30px;height:30px}
    .message{margin-left:40px;align-items:stretch;flex-direction:column}
    .sheet,.card,.pop{background:var(--paper);border:1px solid var(--line);border-radius:18px;box-shadow:0 5px 22px #1e377005}
    .card{border-top-left-radius:4px;overflow:hidden}
    .intro,.sheet{padding:22px 24px}
    .intro p,.sheet p{margin-top:6px}
    .stats{color:var(--brand);font-size:13px;font-weight:600}
    nav{flex-wrap:wrap;gap:4px;padding:0 16px;border-bottom:1px solid var(--line);overflow:auto}
    nav button{white-space:nowrap;border-radius:0;padding:9px 10px 12px;color:var(--sub);border-bottom:2px solid transparent}
    nav .selected{border-color:var(--brand);font-weight:600;color:var(--brand)}
    .task{gap:14px;margin:0 22px;padding:18px 0;border-bottom:1px solid var(--line)}
    .task:last-child{border:0}.task .body{flex:1;min-width:0;overflow-wrap:anywhere}
    .task .body small{display:block;margin-top:4px}.due{text-align:right;white-space:nowrap;font-size:13px;font-variant-numeric:tabular-nums}
    .due small{display:block;margin-top:5px}.tag{border-radius:7px;background:var(--pale);color:var(--brand);padding:4px 8px;font-weight:600;display:inline-block}
    .soon,.warn{background:var(--sand);color:var(--hot)}.late,.danger{color:var(--red)}.late{background:var(--bg)}.warn{padding:12px 16px;border-radius:12px;font-size:13px;overflow-wrap:anywhere}
    .check{border:1.5px solid var(--sub);border-radius:50%;width:26px;height:26px;padding:0;line-height:22px;flex-shrink:0;color:var(--brand)}.check:hover{border-color:var(--brand)}
    .edit{padding:4px 6px;color:var(--sub);font-size:13px}
    .meter{padding:16px 22px;background:var(--pale);border-radius:14px;margin:18px 0}
    .meter progress{width:100%;height:10px;margin:8px 0;accent-color:var(--brand)}
    .limits{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:12px}
    .storage-rows{max-height:240px;overflow:auto}.storage-rows .row{font-size:13px;border-bottom:1px solid var(--line);padding:9px 2px}
    .storage-rows small{margin-left:auto}.storage-rows .row{flex-wrap:wrap}.storage-rows .row span:last-of-type{min-width:90px;text-align:right}.storage-rows button{font-size:13px;padding:5px 9px}.storage-rows .locked{min-width:46px;text-align:center}
    .foot{display:flex;flex-wrap:wrap;gap:6px 14px;margin:4px 0 0}
    .empty{padding:36px 20px;text-align:center;color:var(--sub)}.empty p{margin:8px auto 18px;max-width:420px}
    .sheet{max-width:680px;margin:auto}.sheet label{display:block;margin:14px 0 5px;font-weight:500}
    .sheet label.row{display:flex}.sheet h3{margin:20px 0 8px;padding-top:16px;border-top:1px solid var(--line)}
    .actions{justify-content:flex-end;margin-top:24px;flex-wrap:wrap}.actions .danger{margin-right:auto}
    .ball{position:fixed;right:24px;bottom:108px;display:flex;flex-direction:column;align-items:flex-end;gap:14px;z-index:2147483000;pointer-events:auto}
    .orb{position:relative;padding:0;display:block;border-radius:26%;touch-action:none;cursor:grab;isolation:isolate}
    .orb img{display:block;width:100%;height:100%;pointer-events:none}.orb:hover{background:transparent;transform:scale(1.03)}
    .orb b{position:absolute;right:-2px;top:-2px;border-radius:18px;min-width:22px;padding:2px 6px;color:#132653;font-size:12px;background:#ffcd24;border:2px solid white}
    @keyframes flash{50%{opacity:.55}}
    .pulse{animation:flash 1.55s ease-in-out 4}@media(prefers-reduced-motion:reduce){.pulse{animation:none;outline:3px solid #ffcd24}}
    .byline{font-weight:500;color:#705638;overflow-wrap:anywhere}.alarm .byline{display:block;margin:3px 0;font-size:12px}
    .pop{width:min(336px,calc(100vw - 32px));padding:16px;box-shadow:0 8px 40px #10285525}
    .alarm-list{max-height:40vh;overflow:auto;margin:8px 0}.alarm{border-top:1px solid var(--line);padding:10px 0;overflow-wrap:anywhere}.alarm small{display:block;color:var(--hot)}
    @container(max-width:610px){.message{margin:0}.task{flex-wrap:wrap;margin:0 15px;gap:8px}.task .body{min-width:70%}.due{display:flex;gap:8px;align-items:center;margin-left:26px}.due small{margin:0}.intro,.sheet{padding:17px}.row{flex-wrap:wrap}.tools{gap:3px}header{padding:12px 4%}.tools button{font-size:12px;padding:6px 8px}}
    .question{background:#f4dfac;color:#604220}.task{gap:10px;padding:14px 0}.task .edit{white-space:nowrap}.task:hover{background:#fcf5e5}.intro{background:linear-gradient(110deg,#fff6dd,#fffcf3)}.card,.sheet{box-shadow:0 6px 26px #78451709}.pop{box-shadow:0 8px 30px #63390f22}.pager{padding:12px 18px;justify-content:center}.tag{font-size:12px}.alarm .edit{float:right}.tagname{color:#9c4214;margin-right:6px}.orb{box-shadow:0 5px 12px #55341820}.muted{color:var(--sub)}.task .body>b{white-space:pre-wrap}.task .body small{white-space:normal}.intro .sub{line-height:1.75}.task .body b{font-size:14px}.ball{bottom:24px}.foot{line-height:1.85}.wrap{width:min(92%,880px)}@container(min-width:1100px){.attention .wrap{width:min(calc(100% - 430px),840px);margin-left:max(4%,calc((100% - 1120px) / 2))}}@container(max-width:610px){nav{padding:0 4px;gap:0;flex-wrap:wrap}nav button{font-size:12px;padding:9px 6px}.orb{max-width:48px;max-height:48px}}.hint{background:#fcf4dd;padding:8px 14px;color:var(--sub);font-size:12px;border-radius:10px}button:focus-visible{outline:2px solid var(--brand)}
    .drawer{position:fixed;right:clamp(8px,2vw,32px);bottom:clamp(8px,3vh,28px);width:min(730px,calc(100vw - 24px));max-height:calc(100dvh - 48px);display:flex;flex-direction:column;z-index:2147483000;pointer-events:auto;background:var(--paper);border:1px solid var(--line);border-radius:18px;box-shadow:0 8px 36px #63390f2b;container-type:inline-size;overflow:hidden;contain:layout paint}
    .strip{background:#fff2d4;padding:14px 20px;flex:none}.drawer nav,.drawer .pager{flex:none}.drawer .pager{border-top:1px solid var(--line);padding:7px 12px}.browse,.drawer .sheet{overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;min-height:0}.browse{flex:1 1 auto;max-height:64dvh;overflow-y:auto;touch-action:pan-y}.drawer .task{padding:12px 0;margin:0 16px}.drawer .pager button{padding:5px 10px}.drawer .sheet{border:none;box-shadow:none}.drawer .sheet p{overflow-wrap:anywhere}
    @container(max-width:610px){.drawer nav{padding:0 8px}.drawer .task .body{flex-basis:80%}.drawer .task .due{flex-wrap:wrap;margin-left:0}.drawer .strip{padding:10px 14px}}
    @media(max-height:440px){.strip small{display:none}.strip{padding:5px 12px}.drawer{max-height:calc(100dvh - 18px);bottom:8px}.drawer nav{max-height:72px;overflow:auto}}
    `
    const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
    const local=t=>new Date(+new Date(t)+28800000).toISOString().slice(0,16)
    const stamp=t=>t ? local(t).slice(5).replace('T',' ').replace('-','/'):'未设置'
    function left(t) {
      if(t.done) return '已完成'
      if(!t.due) return '时间待确认'
      const n=Math.ceil(Math.abs(t.due-Date.now())/60000)
      return (t.due<=Date.now()?'逾期 ':'剩余 ')+(n>=1440?Math.floor(n/1440)+'天 ':'')+
        (n>=60?Math.floor(n%1440/60)+'小时 ':'')+ (n<1440 && (n%60||!n)?(n%60)+'分':'')
    }
    const action=(key,label,cls='',extra='')=>`<button type="button" class="${cls}" data-op="${key}" ${extra}>${label}</button>`
    const homeButton=action('home','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/></svg>返回主页','line home')
    function form(c,desktopAvailable,hasItems) {
      const check=(key,label)=>`<label class="row"><input type="checkbox" name="${key}" ${c[key]?'checked':''}>${label}</label>`
      return `<form class="sheet" id="config"><h2>同步与提醒</h2>
      <p class="sub">每 1,440 分钟回看近 7 天，所有时间均为北京时间。</p>
      ${check('enabled','启用本机定时读取和提醒')}
      <p class="sub">保存后会在后台定时读取 Better WeChat 数据，候选待办保存在本机。</p>
      ${desktopAvailable?check('startup','登录 Windows 时启动 DSH 桌面版'):''}
      <label>检查已有快照中的新增消息<select name="checkMinutes">${[15,30,60,120,0].map(n=>`<option value="${n}" ${n===(c.checkMinutes??30)?'selected':''}>${n?'每 '+n+' 分钟':'仅每日复盘'}</option>`).join('')}</select></label>
      <small>每 5 分钟检测微信运行状态。上游只支持全量刷新，检查新增时不会重新采集微信。</small>
      <h3>从哪些消息里找待办</h3>
      ${check('pinned','关注未开免打扰的置顶群')}
      ${check('mention','所有群中 @我的消息 · 自动识别本人')}
      ${check('direct','私信 · 好友和其他私聊') }${check('all','群聊中 @所有人 的消息')}
      <small>仅保留近七天的消息，免打扰群只看 @我 和 @所有人。更改来源会重建清单并清除手动编辑和完成标记。</small>
      <details><summary>可选补充</summary><label>备用昵称<input name="aliases" value="${esc(c.aliases.join('，'))}" placeholder="缺少账号标记时按昵称匹配"></label>
      <label>额外关注的群聊<input name="groups" value="${esc(c.groups.join('，'))}" placeholder="可留空"></label></details>
      <h3>微信数据</h3>
      ${check('refresh','每日复盘和手动同步前刷新微信快照')}
      <small>需要登录电脑微信。上游会在本机全量采集并建立索引，可能占用较多时间和磁盘。关闭时只读已有数据。</small>
      ${check('stream','索引超限时，从上游完整导出分段读取')}
      <h3>任务识别与隐私</h3>
      <label>分析方式<select name="ai"><option value="off">本地规则 · 不调用模型</option><option value="local" ${c.ai==='local'?'selected':''}>本地模型 · Ollama</option><option value="deepseek" ${c.ai==='deepseek'?'selected':''}>云端模型 · DeepSeek</option></select></label>
      <small>改期后自动更新时间，已手动修改的时间会保留。疑似已完成的任务需你确认。</small>
      <p id="local-hint" class="sub" ${c.ai==='local'?'':'hidden'}>连接本机 127.0.0.1:11434，默认模型 qwen3:8b。不可用时回退到规则。</p>
      <div id="privacy" ${c.ai==='deepseek'?'':'hidden'}>
      <p class="warn">限定发给 DeepSeek 的范围。会发送候选消息片段、时间和相关任务，可能含个人信息且产生费用。请在宿主环境设置 LOOPBACK_DEEPSEEK_KEY。</p>
      ${check('aiDirect','允许发送已选私信中的候选片段')}
      ${check('aiAll','允许发送已选 @所有人 消息中的候选片段')}
      <label>允许云端分析的群名或 ID<input name="aiGroups" value="${esc((c.aiGroups||[]).join('，'))}" placeholder="仅限已纳入读取范围的群聊"></label>
      </div>
      <h3>悬浮球</h3>
      <label>显示位置<select name="mode"><option value="web">仅 DSH 网页端</option><option value="desktop" ${c.mode==='desktop'?'selected':''} ${desktopAvailable?'':'disabled'}>Windows 桌面置顶</option></select></label>
      <label>大小　<output>${c.size}</output> px<input type="range" name="size" min="40" max="120" step="2" value="${c.size}"></label>
      <small>进入 24、12、1 小时提醒区间时闪烁。桌面置顶时，其他人也可能看到待办内容。</small>
      <div class="warn" hidden></div><div class="actions">${hasItems?action('clear','清空并停用','danger'):''}${action('cancel','取消','line')}<button class="primary">保存设置</button></div></form>`
    }
    const bytes=n=>n>=1073741824?(n/1073741824).toFixed(2)+' GiB':n?(n/1048576).toFixed(1)+' MiB':'0 B'
    function storageForm(c,info,busy,note) {
      const label={invalid:'未通过校验',other:'历史快照',active:'正在使用',reserve:'策略保留',recent:'保留期内',changed:'目录有变动',eligible:'可清理',blocked:'暂停清理'}
      const controls=[['keepDays','保留天数',1,90],['keepCount','至少保留份数',2,10],['warnGiB','提醒阈值 (GiB)',1,100]]
      const alert=info && info.total>=c.warnGiB*1073741824
      const canClean=!!(info?.ready&&info.eligible&&info.preview&&!busy)
      return `<form class="sheet" id="retention"><h2>快照存储</h2>
      <p class="sub">自动与批量清理只处理本插件登记的过期快照。单独删除可跳过保留天数和份数限制。</p>
      <div class="meter"><div class="row between"><div><small>快照占用</small><h2>${info?bytes(info.total):'—'}</h2></div><div><small>批量可清理</small><h2>${info?bytes(info.bytes):'—'}</h2></div><div><small>共计</small><h2>${info?info.count+' 份':'—'}</h2></div></div>
      <progress max="${c.warnGiB*1073741824}" value="${info?.total||0}"></progress>
      <small>${alert?'已达到提醒阈值。':'提醒阈值 '+c.warnGiB+' GiB。'}超出阈值不会强制删除。</small></div>
      <label class="row"><input name="autoClean" type="checkbox" ${c.autoClean!==false?'checked':''}>自动清理过期快照</label>
      <div class="limits">${controls.map(([key,title,min,max])=>`<label>${title}<input type="number" name="${key}" min="${min}" max="${max}" required value="${c[key]}"></label>`).join('')}</div>
      <div class="actions"><button class="primary" ${busy?'disabled':''}>保存策略</button>${action('preview','重新预览','line',busy?'disabled':'')}${action('clean','立即清理','line',canClean?'':'disabled')}</div>
      <p class="warn" ${note?'':'hidden'}>${esc(note)}</p>
      <h3>历史快照</h3><small>仅可删除同账号、校验通过且未使用的快照。删除会永久移除该份导出和数据库副本。</small>
      <p class="sub">${busy?'正在核对本地快照…':!info?'暂时无法取得快照列表。':info.eligible?'可清理 '+info.eligible+' 份。清理前将重新校验。':'暂无符合批量清理策略的快照。'}${info?.skipped?' 跳过 '+info.skipped+' 个异常目录。':''}</p>
      <div class="storage-rows">${(info?.rows||[]).map(r=>`<div class="row between"><span>${r.at?local(r.at*1000).replace('T',' '):'未知日期'}</span><small>${bytes(r.bytes)}</small><span class="${r.reason==='eligible'?'stats':'sub'}">${label[r.reason]||'保护中'}</span>
        ${r.key?action('removeSnapshot','删除','line danger','data-key="'+esc(r.key)+'" aria-label="删除 '+esc(stamp(r.at*1000))+' 的历史快照"'+(busy||!info.preview?' disabled':'')):'<small class="locked">保护中</small>'}</div>`).join('')}</div>
      <h3>最近 30 天的清理记录</h3>
      ${(info?.logs||[]).map(l=>`<p class="sub">${stamp(l.at*1000)}　${l.mode==='auto'?'自动':l.mode==='single'?'单份':'手动'}清理 ${l.deleted} 份，释放 ${bytes(l.bytes)}${l.failed?'，有文件未能清理':''}</p>`).join('')||'<small>暂无清理记录</small>'}
      </form>`
    }
    const attribution=t=>`<span class="byline">${esc(t.byline||('发信人 '+(t.sender||'未知')+(t.source&&t.source!==t.sender?' · 来自 '+t.source:'')))}</span>`
    function editor(t,compact=false) {
      return `<form class="sheet" id="edit"><div class="row between"><h2>核对待办</h2>${compact?homeButton:''}</div><p class="sub">${attribution(t)} · ${stamp(t.sent)}</p>
      <label>事项<input name="title" maxlength="320" required value="${esc(t.title)}"></label>
      <label>截止时间（北京时间）<input name="due" type="datetime-local" max="2099-12-31T23:59" value="${t.due?local(t.due):''}"></label>
      <small>留空表示时间待确认，不触发提醒。</small><div class="warn" hidden></div><div class="actions">${action('cancel','取消','line')}<button class="primary">保存</button></div></form>`
    }
    function task(t) {
      const attr=`data-id="${t.id}"`
      const delta=t.due-Date.now()
      return `<div class="task">${t.ignored||t.notice?'':action('done',t.done?'✓':'','check',attr+' aria-label="'+(t.done?'恢复待办':'标记完成')+'"')}
      <div class="body"><b>${esc(t.title)}</b><small>${t.tag?'<span class="tagname">'+esc(t.tag)+'</span>':''}${attribution(t)}　${stamp(t.sent)}${t.ai?' · AI 提取':''}</small>
      ${t.rescheduled?`<small class="stats">已改期 · 原截止 ${stamp(t.previousDue)}</small>`:''}
      ${t.suggestion&&!t.done&&!t.ignored?`<div class="row"><small class="stats">可能已完成</small>${action('done','确认完成','edit',attr)}${action('dismiss','仍需处理','edit',attr)}</div>`:''}</div>
      ${t.ignored?action('restore','恢复','line',attr):`${t.notice?'':`<div class="due"><span data-clock="${t.id}" class="tag ${!t.done && t.due ? delta<=0?'late':delta<=86400000?'soon':'':''}">${left(t)}</span>
      <small>${t.due?'截止 '+stamp(t.due)+(t.guessed?' · 推定':''):'请补充截止时间'}</small></div>`}
      ${action('edit',t.notice?'设待办':'编辑','edit',attr)}
      ${action('ignore','忽略','edit',attr)}`}</div>`
    }
    const pageSize=20
    const lists=new WeakMap()
    function categorize(s) {
      if(lists.has(s)) return lists.get(s)
      const groups=[[],[],[],[],[],[]]
      for(const t of s.items) {
        if(t.ignored) {groups[4].push(t);continue}
        if(t.tag) groups[2].push(t)
        if(t.done) groups[3].push(t)
        else if(!t.notice) {groups[t.due?0:1].push(t);groups[5].push(t)}
      }
      groups[2].sort((a,b)=>b.sent-a.sent)
      lists.set(s,groups)
      return groups
    }
    function soonCount(s) {
      const now=Date.now()
      return categorize(s)[0].filter(t=>t.due>now&&t.due-now<=86400000).length
    }
    function panel(s,tab,index,compact=false) {
      const groups=categorize(s), pending=groups[0].length+groups[1].length
      const enabled=s.config.enabled,list=groups[tab],pages=Math.ceil(list.length/pageSize),p=Math.min(index,Math.max(0,pages-1))
      const labels=['待处理','待确认','@ 消息','已完成','已忽略','全部待办']
      const tabs=`<nav>${[5,0,1,2,3,4].map(i=>action('tab',labels[i]+' '+groups[i].length,tab===i?'selected':'','data-tab="'+i+'" aria-pressed="'+(tab===i)+'"')).join('')}</nav>`
      const retention=tab===2?'首次进入此栏后隔日 0 点移出，未完成的待办仍保留。':
        tab===3||tab===4?'进入此栏后隔日 0 点清除。例如周一操作，周三 0 点清除。':''
      const hint=retention?`<p class="sub" style="margin:8px 20px">${retention}（北京时间）</p>`:''
      const rows=list.slice(p*pageSize,(p+1)*pageSize).map(task).join('')||`<div class="empty">${s.busy?'正在读取微信快照…':s.warning && !s.last?'暂无有效同步结果':tab===0&&groups[1].length?'有待确认的事项，请补充截止时间。':'本栏暂无事项'}</div>`
      const pager=pages>1?`<div class="row pager">${action('back','上一页','line',p?'':'disabled')}<small>${p+1} / ${pages}</small>${action('next','下一页','line',p+1<pages?'':'disabled')}</div>`:''
      if(compact) return `<div class="strip row between"><div><h1>微信待办 · ${pending} 项</h1><small>近 7 天 · 逾期满 48 小时自动清除</small></div><div class="tools">${homeButton}${action('close','收起','line')}</div></div>
        ${s.error?'<div class="hint">'+esc(s.error)+'</div>':''}${tabs}<div class="browse" tabindex="0">${hint}${rows}</div>${pager}`
      return `<div class="question">看看近 7 天的待办和 @ 消息</div>
        <div class="person"><img class="avatar" src="${icon}"><b>Loopback</b><small>${s.busy?'后台同步中…':s.last?stamp(s.last)+' 更新':'本机助手'}</small></div>
        <div class="message">${[s.warning,s.desktopError,s.error,s.space?.failed?'快照维护未完成，请进入存储查看。':s.space?.total>=s.config.warnGiB*1073741824?'快照已占用 '+bytes(s.space.total)+'，可进入存储查看。':''].filter(Boolean).map(x=>'<div class="hint">'+esc(x)+'</div>').join('')}
        <div class="card">${!enabled?`<div class="empty"><h2>开启微信待办</h2><p>选择私信、群聊或 @ 提醒。每天自动整理，临近截止时悬浮球会提醒你。</p>${action('settings','选择消息来源','primary')}</div>`:
        `<div class="intro"><div class="row between"><h2>${pending} 项待办</h2><span class="stats"><span data-soon>${soonCount(s)}</span> 项将在 24 小时内到期</span></div>
        <p class="sub">近 7 天 · 逾期满 48 小时自动清除 · 免打扰群仅保留勾选的 @ 消息</p></div>
        ${tabs}${hint}${rows}${pager}`}</div>
        <div class="foot sub"><span>微信快照　${s.snapshot?stamp(s.snapshot):'尚未读取'}</span>${enabled&&s.nextCheck?'<span>检查新增　'+stamp(s.nextCheck)+'</span>':''}<span>下次复盘　${enabled&&s.attempt?stamp(s.attempt+86400000):'—'}</span><span>北京时间</span><span>${s.config.ai==='deepseek'?'DeepSeek 云端':s.config.ai==='local'?'本地模型':'本地规则'}${s.config.startup?' · 登录自启':''}</span></div></div>`
    }

    function updateTimes(body,s) {
      const clocks=body.querySelectorAll('[data-clock]')
      if(!clocks.length) return
      const items=new Map(s.items.map(t=>[t.id,t]))
      for(const node of clocks) {
        const t=items.get(node.dataset.clock)
        if(!t) continue
        const value=left(t)
        if(node.textContent!==value) node.textContent=value
        if(node.classList.contains('tag')) {
          const delta=t.due-Date.now()
          node.className='tag '+(!t.done&&t.due ? delta<=0?'late':delta<=86400000?'soon':'' : '')
        }
      }
      const soon=body.querySelector('[data-soon]')
      if(soon) soon.textContent=soonCount(s)
    }
    function apply(ctx) {
      const listeners=new Set()
      let state,seq=0,loading=false,panelCount=0,lastRead=0,writing=0,minute=0
      async function request(body) {
        if(body) writing++
        try {return await send(body)} finally {if(body) writing--}
      }
      async function send(body) {
        const n=++seq
        const r=await fetch(url+'api',{method:body?'POST':'GET',headers:{'x-loopback':'1','Content-Type':'application/json',...(!body&&state?.revision?{'x-loopback-revision':state.revision}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'})
        if(r.status===204) {
          if(n!==seq||!state) return
          lastRead=Date.now()
          if(minute!==Math.floor(lastRead/60000)) {minute=Math.floor(lastRead/60000);listeners.forEach(fn=>fn(true))}
          return
        }
        if(!r.ok) throw Error((await r.json().catch(()=>null))?.error || '请通过本机已登录的 DSH 打开（'+r.status+'）')
        const value=await r.json()
        if(seq===n) {lastRead=Date.now();minute=Math.floor(lastRead/60000);state=value;listeners.forEach(fn=>fn())}
      }
      async function refresh() {
        if(loading || writing || !listeners.size || document.hidden || (state && Date.now()-lastRead<1500)) return
        loading=true
        try{await request()}catch(e){state={config:{enabled:false},items:[],alarms:[],error:e.message};listeners.forEach(fn=>fn())}
        finally{loading=false}
      }
      ctx.effect(()=>{
        const timer=setInterval(refresh,10000)
        document.addEventListener('visibilitychange',refresh)
        return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
      },'loopback: poll')
    function mount(el,overlay) {
        const previousPointerEvents=el.style.pointerEvents
        if(overlay) el.style.pointerEvents='none'
        const root=el.shadowRoot||el.attachShadow({mode:'open'})
        root.innerHTML=`<style>${css}</style><div id="body" style="height:${overlay?0:'100%'}"></div>`
        const body=root.getElementById('body')
        if(!overlay) {panelCount++;listeners.forEach(fn=>fn())}
        let storageInfo=null,working=false,notice=''
        let drawer=false,savedScroll=0,focusBefore=null
        let page='',tab=5,index=0,peek=false,collapsed='',expanded=false,editing,prev='',pos,drag,skip=false
        function paint(force=false) {
          if(!state) { if(!overlay) body.textContent='正在连接本机 DSH…';return }
          if(overlay && (!state.config.enabled || (state.config.mode!=='web'&&!state.desktopError))) {
            drawer=false;page='';peek=expanded=false
          }
          if(drag || page && !force) return
          const s=state
          if(!page) index=Math.min(index,Math.max(0,Math.ceil(categorize(s)[tab].length/pageSize)-1))
          let html=''
          if(drawer) {
            html=`<section class="drawer" role="dialog" aria-label="全部微信待办" tabindex="-1">${page==='edit'?editor(editing,true):panel(s,tab,index,true)}</section>`
          } else if(overlay) {
            if(s.config.enabled && (s.config.mode==='web'||s.desktopError)) {
              const alarms=s.alarms
              const key=s.alarms.map(a=>a.id+a.level).join('-')
              if(panelCount && !expanded) peek=false
              const show=peek || (!panelCount && alarms.length && collapsed!==key)
              let shortlist=[]
              if(show && alarms.length) {
                const ids=new Map(s.items.map(t=>[t.id,t]))
                shortlist=alarms.map(a=>({...ids.get(a.id),level:a.level}))
              } else if(show) {
                for(const t of s.items) {
                  if(!t.ignored&&!t.notice&&!t.done&&(!t.due||t.due>Date.now())) shortlist.push(t)
                  if(shortlist.length===5) break
                }
              }
              html=`<div class="ball" style="${pos?'right:'+pos.x+'px;bottom:'+pos.y+'px':''}">
              ${show?`<div class="pop"><div class="row between"><b>${alarms.length?'临近截止 · '+alarms.length+' 项':'近期待办'}</b>${action('fold','收起','edit')}</div>
              <div class="alarm-list">${shortlist.map(t=>`<div class="alarm">${action('ignore','忽略','edit','data-id="'+t.id+'"')}<b>${esc(t.title)}</b>${attribution(t)}<small>${t.level?t.level+'h 提醒 · ':''}<span data-clock="${t.id}">${left(t)}</span> · ${stamp(t.due)}</small></div>`).join('')||'<small>暂无即将到期的事项</small>'}</div><div class="row between">${action('open','查看全部待办 →','primary')}${alarms.length?action('ack','知道了','line'):''}</div></div>`:''}
              <button data-op="peek" class="orb ${alarms.length?'pulse':''}" title="查看近期待办 · 拖动调整位置" style="width:${s.config.size}px;height:${s.config.size}px"><img src="${icon}" alt="微信待办">${alarms.length?'<b>'+alarms.length+'</b>':''}</button></div>`
            }
          } else {
            html=`<main><header><div class="row"><img src="${icon}" class="avatar"><div><h1>微信待办</h1><small>Loopback · ${s.config.enabled?'每日同步':'未启用'}</small></div></div>
            <div class="tools">${homeButton}${action('storage','存储','line')}${action('settings','设置','line')}${s.config.enabled?action('sync',s.busy?'同步中…':'立即同步','primary',s.busy?'disabled':''):''}</div></header><div class="${s.alarms.length && (s.config.mode==='web' || s.desktopError)?'attention':' '}"><div class="wrap">
            ${page==='storage'?storageForm(s.config,storageInfo,working,notice):page==='settings'?form(s.config,s.desktopAvailable,s.items.length || s.config.enabled):page==='edit'?editor(editing):panel(s,tab,index)}</div></div></main>`
          }
          if(prev===html && !force) return
          const scroll=body.querySelector('main')?.scrollTop||0
          const browse=body.querySelector('.browse')?.scrollTop||0
          const focused=root.activeElement
          const inDrawer=drawer&&!!focused
          const target=focused?.dataset.op
          const list=body.querySelector('.alarm-list')?.scrollTop||0
          body.innerHTML=prev=html
          if(body.querySelector('main')) body.querySelector('main').scrollTop=force?0:scroll
          if(body.querySelector('.alarm-list')) body.querySelector('.alarm-list').scrollTop=list
          if(drawer) {
            const pane=body.querySelector('.browse')
            if(pane) pane.scrollTop=force?savedScroll:browse
            if(inDrawer||force) {
              const button=target&&['next','back','tab'].includes(target)?body.querySelector(target==='tab'?'nav .selected':'[data-op="'+target+'"]:enabled'):null
              ;(button||body.querySelector('#edit input,.drawer .strip button')||pane)?.focus({preventScroll:true})
            }
          } else if(overlay) reposition()
        }
        function reposition() {
          const box=body.querySelector('.ball')
          if(!box) return
          const x=Math.min(Math.max(8,pos?.x??24),Math.max(8,innerWidth-box.offsetWidth-8))
          const y=Math.min(Math.max(8,pos?.y??24),Math.max(8,innerHeight-box.offsetHeight-8))
          box.style.right=x+'px';box.style.bottom=y+'px'
        }
        body.onpointerdown=e=>{
          const orb=e.target.closest('.orb')
          if(!orb) return
          const box=orb.parentElement.getBoundingClientRect()
          skip=false
          drag={x:e.clientX,y:e.clientY,r:innerWidth-box.right,b:innerHeight-box.bottom}
          orb.setPointerCapture(e.pointerId)
        }
        body.onpointermove=e=>{
          if(!drag)return
          const dx=drag.x-e.clientX,dy=drag.y-e.clientY
          if(Math.hypot(dx,dy)>4) skip=true
          if(skip){pos={x:drag.r+dx,y:drag.b+dy};reposition()}
        }
        body.onpointerup=body.onpointercancel=body.onlostpointercapture=()=>{drag=null}
        function showError(e) {
          const err=body.querySelector('form .warn')
          if(err){err.hidden=false;err.textContent=e.message}
          else {state.error=e.message;paint(true)}
        }
        async function manage(op,options={}) {
          if(working) return
          const single=op==='removeSnapshot'
          if(single) {
            const row=storageInfo?.rows?.find(r=>r.key===options.key)
            if(!row || !storageInfo.preview || !confirm('永久删除 '+local(row.at*1000).replace('T',' ')+' 的历史快照（'+bytes(row.bytes)+'）？\n包含该份导出及数据库副本，不受保留天数和份数限制。操作无法撤销。')) return
            options.preview=storageInfo.preview
            options.confirm=true
          }
          if(op==='clean'){
            if(!storageInfo?.preview || !confirm('将永久删除 '+storageInfo.eligible+' 份过期快照，预计释放 '+bytes(storageInfo.bytes)+'。确认清理？')) return
            options.preview=storageInfo.preview
            options.confirm=true
          }
          page='storage';working=true;notice='';paint(true)
          try {
            if(op==='retention') await request({op,...options})
            if(single||op==='clean') {
              await request({op,...options})
              const result=state.storage
              notice='已清理 '+result.deleted+' 份，释放 '+bytes(result.freed)+(result.failed?'。快照被占用或状态已变化，请检查后重试。':'。')
            }
            await request({op:'preview'})
            storageInfo=state.storage
            if(op==='retention') notice='清理策略已保存。'
          } catch(e) {notice+=e.message;storageInfo=null}
          finally {working=false;if(page==='storage')paint(true)}
        }
        function returnHome() {
          const form=body.querySelector('form')
          if(form?.dataset.dirty && !confirm('有尚未保存的修改，放弃修改并返回主页？')) return
          page='';tab=5;index=0;savedScroll=0;editing=undefined
          paint(true)
          body.querySelector('nav .selected, .empty button')?.focus({preventScroll:true})
        }
        function closeDrawer() {
          savedScroll=body.querySelector('.browse')?.scrollTop??savedScroll
          drawer=false;page='';peek=expanded=false
          collapsed=state.alarms.map(a=>a.id+a.level).join('-')
          paint(true)
          const dest=focusBefore?.isConnected?focusBefore:body.querySelector('.orb')
          dest?.focus({preventScroll:true})
          focusBefore=null
        }
        body.onkeydown=e=>{
          if(!drawer||e.key!=='Escape'||e.isComposing) return
          e.preventDefault();e.stopPropagation()
          if(page==='edit') {page='';paint(true)}
          else closeDrawer()
        }
        body.onclick=async e=>{
          const b=e.target.closest('[data-op]')
          if(!b || !state) return
          e.stopPropagation()
          const {op,id,tab:target}=b.dataset
          const item=id?state.items.find(t=>t.id===id):null
          try {
            if(op==='home') return returnHome()
            if(op==='removeSnapshot') return await manage(op,{key:b.dataset.key})
            if(['storage','preview','clean'].includes(op)) return await manage(op)
            if(op==='peek' && skip) {skip=false;return}
            if(op==='open') {
              drawer=true;peek=expanded=false;page='';tab=5;index=0;savedScroll=0
              collapsed=state.alarms.map(a=>a.id+a.level).join('-')
              focusBefore=document.activeElement===el?null:document.activeElement
              paint(true)
              return
            }
            if(op==='close') return closeDrawer()
            if(['peek','fold','ack'].includes(op)) {
              expanded=peek=op==='peek'&&!body.querySelector('.pop')
              collapsed=state.alarms.map(a=>a.id+a.level).join('-')
              paint()
              if(op!=='ack') return
            }
            if(op==='ignore'||op==='restore') return await request({op:'ignore',id,ignored:op==='ignore'})
            if(op==='ack') return await request({op,ids:Object.fromEntries(state.alarms.map(x=>[x.id,x.level]))})
            if(op==='clear') {
              if(!confirm('清空此插件在本机保存的待办和设置？微信和上游索引不受影响。')) return
              await request({op});page=''
            }
            if(op==='done') return await request({op:'edit',id,done:!item.done})
            if(op==='dismiss') return await request({op:'edit',id,dismiss:true})
            if(op==='sync') return await request({op})
            if(op==='cancel') page=''
            if(op==='settings' && state.config.groups) page='settings'
            if(op==='edit') {savedScroll=body.querySelector('.browse')?.scrollTop||0;editing=item;page='edit'}
            if(op==='tab') {tab=+target;index=0}
            if(op==='next') index++
            if(op==='back') index=Math.max(0,index-1)
            if(op==='tab'||op==='next'||op==='back') {page='';savedScroll=0}
            paint(true)
          } catch(err){showError(err)}
        }
        body.oninput=e=>{
          if(e.target.form) e.target.form.dataset.dirty='1'
          if(page==='storage'){
            body.querySelectorAll('[data-op=clean],[data-op=removeSnapshot]').forEach(b=>b.disabled=true)
            const message=body.querySelector('form .warn')
            message.hidden=false;message.textContent='请先保存策略以更新预览。'
          }
          if(e.target.name==='size') body.querySelector('output').textContent=e.target.value}
        body.onchange=e=>{
          if(e.target.name==='ai') {
            body.querySelector('#privacy').hidden=e.target.value!=='deepseek'
            body.querySelector('#local-hint').hidden=e.target.value!=='local'
          }
        }
        body.onsubmit=async e=>{
          e.preventDefault()
          const data=Object.fromEntries(new FormData(e.target))
          try {
            if(page==='storage') return await manage('retention',{...data,autoClean:data.autoClean==='on'})
            if(page==='edit') await request({op:'edit',id:editing.id,title:data.title,due:data.due?Date.parse(data.due+':00+08:00'):null})
            else {
              for(const key of ['enabled','all','direct','refresh','stream','startup','aiDirect','aiAll','pinned','mention']) data[key]=data[key]==='on'
              const cloud=data.ai==='deepseek'&&data.enabled
              if(cloud && !confirm('同意定时发送已选范围内的候选文本、任务和时间给 DeepSeek 进行分析？可能产生 API 费用。')) return
              await request({op:'settings',config:data,consent:cloud})
            }
            page='';if(!drawer) {tab=5;index=0};paint(true)
          }catch(err){showError(err)}
        }
        const update=clockOnly=>clockOnly?updateTimes(body,state):paint()
        listeners.add(update);paint();refresh()
        window.addEventListener('resize',reposition)
        return ()=>{listeners.delete(update);if(!overlay){panelCount--;listeners.forEach(fn=>fn())};window.removeEventListener('resize',reposition);root.innerHTML='';el.style.pointerEvents=previousPointerEvents}
      }
      function component(overlay) {
        return function Loopback() {
          const ref=React.useRef(null)
          React.useEffect(()=>mount(ref.current,overlay),[])
          return React.createElement('div',{ref,style:overlay?{display:'contents'}:{height:'100%',width:'100%',minHeight:0}})
        }
      }
      function register(name,options,view) {
        ctx.slots.inject(name,()=>ctx.slots.register({name,...options},view))
      }
      register('sidebar.panellist',{id,order:24,label:()=>'微信待办'},({size=20})=>React.createElement('img',{src:icon,width:size,height:size,alt:''}))
      register('main',{key:id},component(false))
      register('shell.overlay',{id},component(true))
    }
    return {name:'dsh-loopback-wechat',inject:['slots'],apply}
  }
})
