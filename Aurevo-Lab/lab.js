const routes={},chapters={}
function chapter(title,base,entries){
 chapters[title]=[]
 for(const [name,path] of Object.entries(entries)){
 routes[name]=('/'+base+'/'+path).replace(/\/+/g,'/').replace(/\/$/,'')||'/'
 chapters[title].push(name)
 }}
chapter('Meu dia','',{'Hoje':'hoje','Tarefas':'tarefas','Rotinas':'tarefas/rotinas','Agenda':'agenda','Assinar calendário':'agenda/assinar','Importar agenda':'agenda/importar','Listas':'listas','Compartilhar lista':'listas/compartilhar','Hábitos':'habitos','Metas':'metas','Foco':'foco','Resumo':'resumo','Revisão semanal':'resumo/revisao'})
chapter('Finanças','dinheiro',{'Dinheiro':'','Cartões':'cartoes','Lançamentos':'lancamentos','Planejamento':'planejamento','Fechamento':'fechamento','Importar extrato':'importar'})
chapter('Treino e saúde','treinos',{'Treinos':'','Programa':'programa','Biblioteca':'exercicios','Ficha A':'fichas/a','Treinar':'treinar','Evolução':'evolucao','Guardados':'guardado'})
chapter('Vida pessoal','',{'Saúde':'saude','Casa e pets':'casa','Espaços':'espacos','Casal':'espacos/casal','Atividade':'espacos/atividade','Grupo de corrida':'espacos/grupos/corrida','Responsáveis':'espacos/familia/kids','Convite':'convite/demo','Modo criança':'kids','Parear':'kids/parear','Lista recebida':'l/demo'})
chapter('Ferramentas','',{'Perfil':'perfil','Falhas pessoais':'perfil/falhas','Assistente':'assistente','Avisos':'avisos','Buscar':'busca','Lançar':'lancar','Sem conexão':'offline'})
chapter('Preferências','configuracoes',{'Ajustes':'','Aparência':'aparencia','Conta e dados':'conta','Conexões de IA':'conexoes-ia','Preferências de fé':'devocional','Dinheiro livre':'dinheiro','Personalizar Hoje':'hoje','Lixeira':'lixeira','Novos itens':'novos-itens','Períodos':'periodos','Segurança':'seguranca','Expediente':'trabalho'})
chapter('Acesso','',{'Entrar':'entrar','Cadastro':'cadastrar','Confirmar e-mail':'confirmar','Recuperar senha':'esqueci-senha','Redefinir senha':'redefinir-senha','Verificação':'verificar'})
chapter('Área pública','',{'Início':'','Baixar aplicativo':'baixar','Recursos':'o-que-faz','Detalhe do recurso':'o-que-faz/tarefas','Para quem':'para-quem-e','Perguntas':'perguntas','Planos':'planos'})
chapter('Administração','admin',{'Painel admin':'','Administradores':'administradores','Assinaturas':'assinaturas','Contas':'contas','Detalhes da conta':'contas/ana','Falhas':'falhas','Planos admin':'planos','Registro':'registro','Relatórios':'relatorios'})
chapter('Extras','',{'Diário':'diario','Devocional':'devocional','Atlas':'atlas','Laboratório':'lab'})
const keys=Object.keys(routes),byPath=Object.fromEntries(keys.map(n=>[routes[n],n])),B=button,link=(n,l=n,c='')=>B(l,"go('"+n+"')",c),menu=xs=>'<div class="menu">'+xs.map(n=>link(n)).join('')+'</div>',row=s=>'<div class="row">'+s+'</div>',line=(s,v='')=>'<div class="rule"><span class="fill">'+s+'</span>'+v+'</div>',small=s=>'<small>'+s+'</small>',bar=(t,x)=>card('<h2>'+t+'</h2>'+x),options=(n,s,x,v)=>select(n,s,x.map(a=>[a,a]),v)
const previewMode=!!location.search?.includes('preview=');const dbKey='aurevo-lab-v3'
let prefs={dark:false,large:false},seen=[],state='Normal',review=0,resource='Tarefas',customer=0,clockEnd=0,left=1500,clockId,noticeId,installEvent
function initData(){stores.forEach((o,i)=>Object.assign(o,{settings:{},trash:[item('book','Revisar anotações')],tasksArchive:[],approved:false,shared:false,alerts:[['Energia vence hoje',false],['Revisão semanal disponível',false],['Convite para a corrida',true]],limits:1800,expenses:[['Energia',214.90,false],['Internet',129.90,false]],decks:['Supino reto','Crucifixo','Flexão de braço'],chores:[item('pet','Passear com a Mel'),item('plant','Regar samambaia')],routines:[item('sun','Manhã · água, leitura e caminhada')],cards:[['Cartão Roxo',2400,840]],notes:[],adminLog:['Ana criou um grupo','Bruno aceitou o convite'],reviewed:false,diary:'Hoje quero estar presente. Uma coisa de cada vez.',events:[{day:16,time:'09:00',n:'Consulta de rotina'},{day:17,time:'18:30',n:'Encontro de família'}]}))}
initData()
let admin={plans:[['Essencial',0],['Plus',19.9],['Família',34.9]],members:['Marina • proprietária','João • suporte'],subs:['Família','Plus','Essencial'],fails:['Sincronização adiada','Falha ao ler arquivo'],log:['Ambiente de demonstração iniciado']}
try{let s=!previewMode&&JSON.parse(localStorage.getItem(dbKey));if(s){({stores,person,prefs,seen,admin}=s);d=stores[person];fav=new Set(s.stars)}}catch{}
function persist(){if(previewMode)return;try{localStorage.setItem(dbKey,JSON.stringify({stores,person,prefs,seen,admin,stars:[...fav]}))}catch{$('status').textContent='Armazenamento indisponível · sessão temporária'}}
function toast(s){clearTimeout(noticeId);$('toast').hidden=false;$('toast').textContent=s;noticeId=setTimeout(()=>$('toast').hidden=true,2400)}
function themeChange(){prefs.dark=!prefs.dark;render()}
function setPerson(i){person=i;d=stores[i];list=0;filter='Todos';area='Tudo';review=0;clockEnd=0;left=1500;go('Hoje')}
function profiles(){modal('Trocar perfil',names.map((n,i)=>B(n+' · '+['Proprietária','Responsável','Membro'][i],'setPerson('+i+')')).join('')+link('Modo criança','Lia · Criança')+link('Painel admin','Marina · Administração')+link('Perfil'))}
function go(n){if(!routes[n])return;if($('dialog').open)$('dialog').close();state='Normal';page=n;render();window.scrollTo(0,0)}
function fromHash(){if($('dialog').open)$('dialog').close();page=byPath[location.hash.slice(1)]||'Hoje';state='Normal';render();window.scrollTo(0,0)}
window.addEventListener('hashchange',()=>{if(location.hash!=='#'+routes[page])fromHash()})
function mapa(){modal('Índice do caderno','<input type="search" placeholder="Buscar entre 82 telas" aria-label="Buscar tela" oninput="filterMap(this.value)">'+link('Laboratório','Testes e cobertura')+'<div id="maplist"></div>');filterMap('')}
function filterMap(q){$('maplist').innerHTML=Object.entries(chapters).map(([k,x])=>{let m=x.filter(n=>norm(n+' '+routes[n]+' '+k).includes(norm(q)));return m.length?'<div class="mapgroup"><span class="label">'+k+'</span>'+menu(m)+'</div>':''}).join('')||'Nenhuma tela encontrada.'}
const navItems=[['Hoje','House'],['Agenda','CalendarDays'],['Tarefas','ListTodo'],['Listas','ShoppingBasket'],['Hábitos','Target'],['Metas','Flag'],['Dinheiro','Wallet'],['Treinos','Dumbbell'],['Saúde','HeartPulse'],['Devocional','BookOpen'],['Diário','NotebookPen'],['Espaços','Users'],['Ajustes','Settings']]

function quickSync(){
 const small=innerWidth<=1000,b=$('indexBtn')
 if(!small&&$('quick').open)$('quick').close()
 b.title=small?'Menu rápido':$('app').classList.contains('folded')?'Expandir menu':'Recolher menu'
 b.setAttribute('aria-label',b.title)
 b.setAttribute('aria-controls',small?'quick':'side')
 b.setAttribute('aria-expanded',small?!!$('quick').open:!$('app').classList.contains('folded'))
}
function quickToggle(){
 if(innerWidth>1000){
 const folded=$('app').classList.toggle('folded')
 try{localStorage.setItem('aurevo.lab.folded',String(folded))}catch{}
 }else{
 const q=$('quick')
 q.innerHTML='<aside><button autofocus aria-label="Fechar menu">× Fechar</button>'+$('side').innerHTML+'</aside>'
 q.showModal()
 }
 quickSync()
}
if($('quick')){
 try{if(localStorage.getItem('aurevo.lab.folded')==='true')$('app').classList.add('folded')}catch{}
 $('quick').addEventListener('click',e=>{if(e.target===$('quick')||e.target.closest('button'))$('quick').close()},true)
 $('quick').addEventListener('close',quickSync)
 window.addEventListener('resize',quickSync)
 quickSync()
}
function chrome(){
let section=Object.keys(chapters).find(k=>chapters[k].includes(page)),adminPage=section==='Administração'
$('who').textContent=adminPage?'Marina':page==='Modo criança'?'Lia':names[person]
$('crumb').textContent=section+'   /   '+page
let navBtn=([n,ic])=>link(n,'<img src="icones/interface/'+ic+'.svg" alt="">'+n,page===n?'on':'')
$('side').innerHTML=B('<span class="seal"></span> Aurevo',"go('Hoje')",'logo')+B('＋ Novo registro','create()','new')+B('<img src="icones/interface/Menu.svg" alt="">Índice','mapa()')+navItems.map((x,i)=>({0:'<span class="label">01 · Organizar</span>',6:'<span class="label">02 · Minha vida</span>',11:'<span class="label">03 · Compartilhar</span>'}[i]||'')+navBtn(x)).join('')+link('Laboratório','Índice de testes')
$('bottom').innerHTML=navBtn(navItems[0])+navBtn(navItems[2])+B('＋','create()','new')+navBtn(navItems[6])+B('<img src="icones/interface/Menu.svg" alt="">Menu','quickToggle()')
let links=chapters[section]
if(section==='Meu dia')links=page==='Hoje'?[]:['Agenda','Assinar calendário','Importar agenda'].includes(page)?links.slice(3,6):['Listas','Compartilhar lista'].includes(page)?links.slice(6,8):['Tarefas','Rotinas','Agenda','Foco','Resumo','Revisão semanal']
if(section==='Preferências')links=page==='Ajustes'?[]:['Ajustes','Aparência','Segurança']
if(section==='Vida pessoal')links=['Casa e pets','Espaços','Atividade',...(person<2?['Casal','Responsáveis']:[]),'Grupo de corrida']
if(section==='Extras')links=['Diário','Devocional','Atlas']
$('switches').innerHTML=links.length?row(links.map(n=>link(n,n,page===n?'on':'')).join('')):''
$('status').textContent='Mock local · '+(navigator.onLine?'dados fictícios':'sem rede')+' · '+seen.filter(n=>keys.slice(0,78).includes(n)).length+'/78'
}
function render(){
if(!routes[page])page='Hoje'
if(!previewMode&&location.hash!=='#'+routes[page])location.hash='#'+routes[page]
document.title=page+' · Aurevo Lab';document.body.classList.toggle('dark',prefs.dark);document.body.classList.toggle('large',prefs.large)
if(!seen.includes(page))seen.push(page)
if(pages.includes(page))core();else $('screen').innerHTML=extra()
chrome()
if(page==='Hoje'){
$('screen').insertAdjacentHTML('beforeend','<br>'+row(['Resumo','Foco','Assistente','Casa e pets','Personalizar Hoje'].map(n=>link(n)).join('')))
let g=$('screen').querySelector('.three');if(d.settings['Personalizar Hoje']==='Ocultar saldo')g.firstElementChild.hidden=true
}
if(page==='Tarefas'||page==='Hábitos'){
let name=page==='Tarefas'?'tasks':'habits'
$('screen').insertAdjacentHTML('beforeend','<br>'+B('Arquivar concluídos',"archive('"+name+"')")+' '+link('Lixeira'))
}
if(page==='Dinheiro')$('screen').insertAdjacentHTML('beforeend','<br>'+bar('Contas a pagar',d.expenses.map(([n,v,ok],i)=>line(n+' · '+brl(v),ok?'Pago':B('Pagar','pay('+i+')'))).join('')))
if(page==='Listas')$('screen').insertAdjacentHTML('beforeend','<br>'+B('Registrar compra simulada','purchase()'))
if(page==='Saúde')$('screen').insertAdjacentHTML('beforeend','<br>'+bar('Como você está?',row(['Bem','Regular','Cansado'].map(x=>B(x,"d.mood='"+x+"';render()",d.mood===x?'on':'')).join(''))+logForm('Sono e medidas','Sono · 7 h')))
if(page==='Espaços')$('screen').insertAdjacentHTML('beforeend','<br>'+menu(['Convite','Grupo de corrida','Atividade',...(person<2?['Casal','Responsáveis']:[])]))
if(page==='Treinos')$('screen').insertAdjacentHTML('beforeend','<br>'+link('Evolução')+' '+link('Treinar','Usar ficha A'))
if(page==='Foco')tick();if($('cache'))$('cache').textContent=cacheState
if(state!=='Normal')$('screen').innerHTML=head(page,state)+card(({Vazio:'Ainda não há registros.',Erro:'Não foi possível carregar. Tente novamente.',Carregando:'Carregando dados de exemplo…',Offline:'Sem rede. Alterações ficam neste aparelho.'})[state]+'<br><br>'+B('Voltar ao cenário normal',"state='Normal';render()"))
persist()}
function archive(k){let arr=d[k].filter(x=>x.done);if(!arr.length)return toast('Marque um item primeiro');arr.forEach(x=>d.trash.push({...x,source:k}));d[k]=d[k].filter(x=>!x.done);render()}
function pay(i){let e=d.expenses[i];modal('Confirmar pagamento',esc(e[0])+' · '+brl(e[1])+' · simulado',()=>{e[2]=true;d.money-=e[1];d.tx.unshift([e[0],-e[1]])})}
function purchase(){let a=d.lists[list].items.filter(x=>x.done),v=a.reduce((s,x)=>s+x.p*x.q,0);if(!v)return toast('Marque um produto com preço');modal('Registrar compra',a.length+' itens · '+brl(v),()=>{d.tx.unshift([d.lists[list].n,-v]);d.money-=v;a.forEach(x=>x.done=false);page='Lançamentos'})}
function logForm(label,initial){return line(initial)+d.notes.filter(x=>x.label===label).map(x=>line(esc(x.v))).join('')+B('+ Novo registro',"noteForm('"+label+"')")}
function noteForm(label){modal(label,field('v','Registro fictício'),f=>d.notes.push({label,v:f.v}))}
function tick(){if(clockEnd)left=Math.max(0,Math.ceil((clockEnd-Date.now())/1000));if(!left&&clockEnd){clockEnd=0;toast('Sessão concluída')}if($('time'))$('time').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')}
setInterval(tick,1000)
const settings={'Personalizar Hoje':['Mostrar saldo','Ocultar saldo'],'Preferências de fé':['Devocional','Diário','Ambos'],'Dinheiro livre':['Conservador','Personalizado'],'Conexões de IA':['Desativadas','Assistente local simulado'],'Novos itens':['Pessoal','Trabalho'],'Períodos':['Manhã, tarde e noite','Sem divisão'],'Segurança':['Duas etapas desativadas','Duas etapas simuladas'],'Expediente':['09h às 18h','08h às 17h','Flexível']}
function choosePref(i){d.settings[page]=settings[page][i];render();toast('Preferência salva no mock')}
function listSearch(q){$('results').innerHTML=[...keys.filter(k=>norm(k).includes(norm(q))).map(k=>link(k)),...d.tasks.filter(t=>norm(t.n).includes(norm(q))).map(t=>link('Tarefas',esc(t.n))),...d.lists.filter(t=>norm(t.n).includes(norm(q))).map(t=>link('Listas',esc(t.n)))].join('')||'Nada encontrado.'}
function confirmDemo(msg,next){modal('Simulação local',msg,()=>{page=next})}
function extra(){
const h=(s='')=>head(page,s),panel=(title,body)=>h()+bar(title,body)
if(settings[page])return panel('Opções para '+names[person],settings[page].map((s,i)=>line(s,B((d.settings[page]||settings[page][0])===s?'Selecionado':'Usar','choosePref('+i+')'))).join('')+small('Preferência de demonstração local. Nenhuma integração externa é ativada.'))
if(page==='Ajustes')return h('Personalize o caderno.')+menu(chapters['Preferências'].slice(1).concat(['Perfil','Baixar aplicativo']))
if(page==='Aparência')return panel('Leitura',row(B('Claro','prefs.dark=false;render()',!prefs.dark?'on':'')+B('Escuro','prefs.dark=true;render()',prefs.dark?'on':'')+B('Alternar texto grande','prefs.large=!prefs.large;render()'))+'<p class="sub">Uma página de cada vez.</p>')
if(page==='Lixeira')return panel('Registros arquivados',d.trash.map((x,i)=>line(esc(x.n),B('Restaurar','restore('+i+')'))).join('')||'A lixeira está vazia.')
if(page==='Conta e dados')return panel('Dados deste perfil',B('Exportar JSON fictício','download()')+' '+B('Restaurar dados iniciais','resetLab()'))
if(page==='Perfil')return panel(names[person]+' · '+['Proprietária','Responsável','Membro'][person],line('Tarefas',d.tasks.length)+line('Hábitos',d.habits.length)+menu(['Ajustes','Falhas pessoais','Segurança','Entrar']))
if(page==='Falhas pessoais')return panel('Últimos eventos',line('14 dez · importação cancelada','Resolvido')+line('13 dez · rede indisponível','Reconectado'))
if(page==='Buscar')return h('Busque telas, tarefas e listas.')+'<input style="width:100%" placeholder="Buscar no caderno" oninput="listSearch(this.value)"><br><br><div class="menu" id="results">'+keys.slice(0,9).map(n=>link(n)).join('')+'</div>'
if(page==='Avisos')return panel('Sua caixa de entrada',d.alerts.map(([s,ok],i)=>line(s,B(ok?'Lido':'Marcar como lido','d.alerts['+i+'][1]=!d.alerts['+i+'][1];render()'))).join(''))
if(page==='Lançar')return panel('O que deseja registrar?',menuActions(['Gasto','Receita','Tarefa','Hábito','Produto','Lista','Compromisso','Meta']))
if(page==='Assistente')return panel('Rascunho local','<p>Experimente “Mercado 85,90” ou “Ler 10 páginas”.</p><input id="prompt" value="Mercado 85,90" aria-label="Mensagem"> '+B('Preparar rascunho','draft()')+line('Apenas simulação. Nenhuma mensagem é enviada.'))
if(page==='Foco')return panel('Sessão de concentração','<div id="time" class="digit"></div>'+row(B(clockEnd?'Pausar':'Iniciar','clockEnd=clockEnd?0:Date.now()+left*1000;render()','primary')+B('Reiniciar','clockEnd=0;left=1500;render()')+B('Teste de 10 s','clockEnd=0;left=10;render()'))+logForm('Intenção','Revisar proposta'))
if(page==='Rotinas'||page==='Casa e pets'){let k=page==='Rotinas'?'routines':'chores';return panel(k==='chores'?'Cuidados do lar':'Minha rotina',d[k].map((x,i)=>line(img(x.k)+' '+esc(x.n),check(x.done,'d.'+k+'['+i+'].done=this.checked',x.n))).join('')+B('Adicionar',"newRoutine('"+k+"')"))}
if(page==='Resumo')return h('Últimos sete dias · amostra')+grid(bar('Hoje',line('Tarefas concluídas',d.tasks.filter(x=>x.done).length)+line('Hábitos feitos',d.habits.filter(x=>x.done).length)+line('Revisão',d.reviewed?'Feita':'Pendente'))+money())+'<br>'+link('Revisão semanal','Revisar semana','primary')
if(page==='Revisão semanal')return h('Etapa '+(review+1)+' de 4')+bar(['Sua semana','O que ficou','Suas metas','A próxima semana'][review],progress(review+1,4)+[line('Tarefas feitas',d.tasks.filter(x=>x.done).length),rows('Tarefa'),d.goals.map(x=>line(esc(x[1]),brl(x[2]))).join(''),logForm('Plano','Reservar uma manhã livre')][review]+row(B('Voltar','review=Math.max(0,review-1);render()')+B(review===3?'Concluir revisão':'Próximo',review===3?"review=0;d.reviewed=true;go('Resumo')":"review++;render()",'primary')))
if(page==='Assinar calendário'||page==='Compartilhar lista'){let l=page==='Compartilhar lista';return panel(l?esc(d.lists[list].n):'Calendário pessoal',line(d.settings[page]?'Compartilhamento simulado ativo':'Privado',B(d.settings[page]?'Revogar':'Gerar link de exemplo','d.settings[page]=!d.settings[page];render()'))+(d.settings[page]?(l?link('Lista recebida','Pré-visualizar como convidado'):'agenda.example.invalid/ana.ics'):'')+small(' Somente nesta demonstração.'))}
if(page==='Lista recebida')return panel(esc(d.lists[list].n)+' · visitante',d.lists[list].items.map(x=>line(esc(x.n),x.done?'Comprado':'Pendente')).join('')+link('Listas'))
if(page==='Importar agenda'||page==='Importar extrato'){let cal=page==='Importar agenda';return panel('Prévia do arquivo de exemplo',line(cal?'Consulta · 16 dez, 11h':'Padaria · 15 dez',cal?'ICS':'− R$ 29,90')+B(d.settings[page]?'Já importado':'Importar amostra','importDemo()')+line('Nenhum arquivo pessoal é necessário.'))}
if(page==='Lançamentos')return h()+card(row(menuActions(['Gasto','Receita'])+link('Importar extrato'))+'<input placeholder="Filtrar por descrição" oninput="searchTx(this.value)"><div id="ledger">'+ledger('')+'</div>')
if(page==='Cartões')return h()+grid(d.cards.map(([n,max,v],i)=>card('<h2>'+esc(n)+'</h2><div class="num">'+brl(v)+'</div>Limite de '+brl(max)+progress(v,max)+B('Pagar fatura','payCard('+i+')'),'navy')).join('')+card(B('+ Cartão','newCard()')))
if(page==='Planejamento')return h()+bar('Orçamento mensal',line('Limite',brl(d.limits))+progress(d.tx.reduce((s,x)=>s+Math.max(-x[1],0),0),d.limits)+row(B('Definir orçamento',"modal('Orçamento',field('max','Limite',d.limits,'number'),f=>d.limits=+f.max)")+link('Metas')))
if(page==='Fechamento')return panel('Dezembro de 2026',line('Fluxo do mês',brl(d.tx.reduce((s,x)=>s+x[1],0)))+line('Conferência',d.closed?'Fechada':'Aberta')+B(d.closed?'Reabrir mês':'Concluir conferência','d.closed=!d.closed;render()'))

if(page==='Programa')return panel('Hipertrofia · 8 semanas',line('Semana '+(d.week||1),'8 semanas')+progress(d.week||1,8)+row(B('Semana anterior','d.week=Math.max(1,(d.week||1)-1);render()')+B('Próxima semana','d.week=Math.min(8,(d.week||1)+1);render()')+link('Ficha A')))
if(page==='Biblioteca')return h('Escolha um exercício para ver o desenho e incluir na ficha.')+'<input placeholder="Exercício ou grupo" oninput="exerciseSearch(this.value)"><br><br><div id="exercises" class="grid three">'+exercises('')+'</div>'
if(page==='Ficha A'||page==='Treinar')return h('Ficha A · exercícios de exemplo')+card(d.decks.map((n,i)=>line(esc(n),page==='Treinar'?row([1,2,3].map(j=>B(d.sets['f'+i+j]?'✓':'S'+j,"toggleSet('f"+i+j+"')")).join('')):B('Remover','removeEx('+i+')'))).join('')+row(link('Biblioteca')+(page==='Treinar'?B('Concluir treino',"d.sessions=(d.sessions||0)+1;d.last=Object.keys(d.sets).filter(k=>k.startsWith('f')&&d.sets[k]).length;d.sets={};go('Evolução')",'primary'):link('Treinar','Começar treino','primary'))))
if(page==='Guardados')return panel('Fichas salvas',line('Treino A · '+d.decks.length+' exercícios',link('Ficha A'))+line('Programa de força',link('Programa')))
if(page==='Evolução')return h()+grid(bar('Esta semana',line('Treinos',2+(d.sessions||0))+line('Última sessão', (d.last??8)+' séries')+progress(2+(d.sessions||0),5))+bar('Histórico',logForm('Medida','Supino · 30 kg · 10 repetições')))
if(page==='Convite')return panel('Corrida da turma',line('Convite de Ana',d.invite||'Pendente')+row(B('Aceitar',"d.invite='Aceito';go('Grupo de corrida')")+B('Recusar',"d.invite='Recusado';render()")))
if(page==='Grupo de corrida')return panel('Desafio de dezembro',line('Meta coletiva','100 km')+progress(68+(d.km||0),100)+line('Acumulado',(68+(d.km||0))+' km', '')+B('Registrar distância',"modal('Corrida',field('km','Quilômetros','','number'),f=>d.km=(d.km||0)+Number(f.km))"))
if(page==='Casal')return person===2?panel('Espaço privado','Carla não participa deste espaço.'):panel('Acerto do casal',line('Ana pagou','R$ 460,00')+line('Bruno pagou','R$ 240,00')+line('Bruno deve a Ana',d.settled?'Acertado':'R$ 110,00')+B(d.settled?'Desfazer acerto':'Marcar como acertado','d.settled=!d.settled;render()'))
if(page==='Atividade')return panel('Família e grupos',line('15 dez · Bruno','Atualizou Mercado')+line('14 dez · Ana','Criou uma missão')+line('13 dez · Carla','Entrou no grupo'))
if(page==='Responsáveis')return person===2?panel('Acesso restrito','Visão de membro da família.'):panel('Missões de Lia',line('Arrumar a cama',d.approved?'Aprovada':d.requested?'Aguardando aprovação':'Aberta')+row(B('Aprovar',"d.approved=true;d.requested=false;render()")+B('Pedir para refazer',"d.approved=d.requested=false;render()")+link('Parear')+link('Modo criança')))
if(page==='Modo criança')return panel('Olá, Lia!',line(img('bed')+' Arrumar a cama',d.approved?'✓ 10 pontos':d.requested?'Enviado':B('Terminei','d.requested=true;render()'))+line('Meus pontos',d.approved?30:20)+link('Responsáveis','Voltar ao responsável'))
if(page==='Parear'||page==='Verificação')return panel('Código de teste · 123456','<input aria-label="Código de demonstração" id="code" inputmode="numeric" maxlength="6" value="123456"> '+B('Verificar',"$('code').value==='123456'?go(page==='Parear'?'Modo criança':'Painel admin'):toast('Código incorreto')"))
if(page==='Sem conexão')return panel('Você está offline','<p>Exemplo de indisponibilidade da rede. Os registros deste protótipo ficam no navegador.</p>'+link('Hoje','Continuar com dados locais'))
if(page==='Entrar')return panel('Acesso fictício',names.map((n,i)=>line(n+' · '+['Proprietária','Responsável','Membro'][i],B('Entrar','setPerson('+i+')'))).join('')+row(link('Verificação','Admin de teste')+link('Cadastro')+link('Recuperar senha')))
if(page==='Cadastro'||page==='Recuperar senha'||page==='Redefinir senha'||page==='Confirmar e-mail'){
let next={'Cadastro':'Confirmar e-mail','Recuperar senha':'Redefinir senha','Redefinir senha':'Entrar','Confirmar e-mail':'Hoje'}[page];return panel('Ambiente de teste',line('Conta fictícia','ana@example.invalid')+line('Senha de exemplo','••••••••')+small('Etapa simulada. Nenhuma credencial é coletada ou enviada.')+'<br><br>'+link(next,{'Cadastro':'Simular cadastro','Recuperar senha':'Abrir link simulado','Redefinir senha':'Simular redefinição','Confirmar e-mail':'Confirmar e abrir'}[page],'primary'))}
if(page==='Início')return card('<div class="label">Aurevo • Journal</div><h1>Sua vida com <em>mais clareza.</em></h1><p>Da primeira tarefa do dia ao próximo objetivo.</p>'+row(link('Entrar','Experimentar')+link('Recursos')),'cover')+'<br>'+menu(chapters['Área pública'].slice(1))
if(page==='Recursos')return h()+grid(['Tarefas','Hábitos','Agenda','Dinheiro','Espaços','Treinos','Grupo de corrida'].map((n,i)=>card('<div style="width:75px">'+img(['report','water','calendar','money','home','gym','run'][i])+'</div>'+B(n,"resource='"+n+"';go('Detalhe do recurso')"))).join(''),'three')
if(page==='Detalhe do recurso')return panel(resource,({Tarefas:'Organize prioridades e prazos.',Hábitos:'Acompanhe a rotina de cada dia.',Agenda:'Reúna os horários da semana.',Dinheiro:'Confira o saldo livre e as despesas.',Espaços:'Organize a vida em família.',Treinos:'Monte uma ficha de exercícios.','Grupo de corrida':'Registre o progresso coletivo.'})[resource]+'<br><br>'+link(resource,'Experimentar agora','primary'))
if(page==='Para quem')return h()+grid(['Organização pessoal','Vida em casal','Rotina familiar'].map((s,i)=>bar(s,B('Ver como '+names[i],'setPerson('+i+')'))).join(''),'three')
if(page==='Perguntas')return h()+card([['Posso testar sem conta?','Sim. Selecione um perfil fictício em Entrar.'],['Os dados sincronizam?','Nesta versão, os registros ficam neste navegador.'],['Como instalar?','Abra Baixar aplicativo para ver as instruções.']].map(x=>'<details class="card"><summary>'+x[0]+'</summary>'+x[1]+'</details>').join(''))
if(page==='Baixar aplicativo')return panel('Aurevo Lab · PWA','<p>Android • abra o endereço HTTPS no Chrome e selecione Instalar aplicativo ou Adicionar à tela inicial. No iPhone, use Compartilhar no Safari e Adicionar à Tela de Início.</p>'+line('Cache local','<span id="cache">Verificando…</span>')+B('Instalar neste navegador','installApp()')+line('APK','Somente protótipo web.'))
if(page==='Planos'||page==='Planos admin')return h('Valores fictícios mensais')+grid(admin.plans.map(([n,v],i)=>bar(n,'<div class="num">'+brl(v)+'</div>'+(page==='Planos'?link('Cadastro','Testar plano'):B('Editar preço','editPrice('+i+')')))).join(''),'three')
if(page==='Painel admin')return h('Marina · administração simulada')+grid(['3 contas',admin.members.length+' administradores',admin.fails.length+' falhas'].map((n,i)=>bar(n,link(['Contas','Administradores','Falhas'][i]))).join(''),'three')+menu(chapters.Administração.slice(1))
if(page==='Contas'||page==='Assinaturas')return panel('Contas de teste',names.map((n,i)=>line(n+' · '+admin.subs[i],B('Detalhes',"customer="+i+";go('Detalhes da conta')"))).join(''))
if(page==='Detalhes da conta')return panel(names[customer],line('Plano',admin.subs[customer])+line('Tarefas',stores[customer].tasks.length)+B('Trocar plano',"modal('Assinatura',select('v','Plano',admin.plans.map(a=>[a[0],a[0]]),admin.subs[customer]),f=>{admin.subs[customer]=f.v;admin.log.unshift('Plano alterado · '+names[customer])})"))
if(page==='Administradores')return panel('Equipe de teste',admin.members.map(n=>line(esc(n))).join('')+B('Adicionar perfil local',"modal('Perfil',field('n','Nome fictício','Lucas'),f=>{admin.members.push(f.n+' • suporte');admin.log.unshift('Perfil de suporte criado')})"))
if(page==='Falhas')return panel('Eventos técnicos',admin.fails.map((n,i)=>line(n,B('Resolver','resolveFail('+i+')'))).join('')||'Sem falhas pendentes.')
if(page==='Registro')return panel('Histórico administrativo',admin.log.map(n=>line(esc(n))).join(''))
if(page==='Relatórios')return panel('Planos ativos',admin.plans.map(([n,v])=>line(n,admin.subs.filter(x=>x===n).length+' conta(s)')+progress(admin.subs.filter(x=>x===n).length,3)).join('')+line('Receita mensal simulada',brl(admin.subs.reduce((s,x)=>s+admin.plans.find(a=>a[0]===x)[1],0))))
if(page==='Laboratório')return '<a class=btn href=comparar.html>Comparar dispositivos</a><br><br>'+h('78 rotas do projeto e quatro páginas extras. A marca indica visita, não aprovação.')+row(B('Restaurar cenário inicial','resetLab()')+link('Baixar aplicativo')+B('Trocar perfil','profiles()'))+card('<h2>Simular estado em Hoje</h2>'+row(['Normal','Vazio','Carregando','Erro','Offline'].map(v=>B(v,"page='Hoje';state='"+v+"';render()")).join(''))+small('As simulações de estado não alteram a rede. Para testar o cache, desligue a conexão depois da primeira visita.'))+'<br>'+stack(Object.entries(chapters).map(([k,v])=>bar(k,'<div class="menu">'+v.map(n=>link(n,(seen.includes(n)?'✓ ':'')+n)).join('')+'</div>')).join(''))
throw Error(page)}
function exercises(q){return Object.entries(groups).flatMap(([k,[title,...ex]])=>ex.map((n,i)=>norm(n+' '+title).includes(norm(q))?card('<img class="hero" src="treinos/'+k+i+'.svg" alt=""><h3>'+n+'</h3>'+B(d.decks.includes(n)?'Na ficha':'Adicionar à ficha',"addEx('"+n+"')")):'')).join('')||'Nenhum exercício.'}
function exerciseSearch(q){$('exercises').innerHTML=exercises(q)}
function addEx(n){if(!d.decks.includes(n))d.decks.push(n);go('Ficha A')}
function removeEx(i){d.decks.splice(i,1);d.sets={};render()}
function toggleSet(k){d.sets[k]=!d.sets[k];render()}
function editPrice(i){modal('Plano',field('v','Valor',admin.plans[i][1]||1,'number'),f=>{admin.plans[i][1]=+f.v;admin.log.unshift('Valor alterado · '+admin.plans[i][0])})}
function resolveFail(i){admin.log.unshift('Resolvida · '+admin.fails.splice(i,1)[0]);render()}
function restore(i){let x=d.trash.splice(i,1)[0];d[x.source||'tasks'].push({...x,done:false,time:x.time||'12:00',a:x.a||'Pessoal'});render()}
function menuActions(a){return row(a.map(t=>B(t,"edit('"+t+"')")).join(''))}
function newRoutine(k){modal('Adicionar',field('n','Título')+iconField(k==='chores'?'home':'sun'),f=>d[k].push(item(f.k,f.n)))}
function draft(){let s=$('prompt').value,m=s.match(/([0-9]+(?:[.,][0-9]+)?)$/);edit(m?'Gasto':'Tarefa');$('form').elements.n.value=m?s.slice(0,m.index).trim():s;if(m)$('form').elements.value.value=m[0].replace(',','.')}
function importDemo(){if(d.settings[page])return toast('Amostra já importada');d.settings[page]=true;if(page==='Importar agenda'){d.events.push({day:16,time:'11:00',n:'Consulta importada'});day=16;go('Agenda')}else{d.tx.unshift(['Padaria',-29.9]);d.money-=29.9;go('Lançamentos')}}
function ledger(q){return d.tx.filter(t=>norm(t[0]).includes(norm(q))).map(t=>line(esc(t[0]),brl(t[1]))).join('')||'Sem lançamentos.'}
function searchTx(q){$('ledger').innerHTML=ledger(q)}
function newCard(){modal('Novo cartão',field('n','Apelido')+field('v','Limite',1500,'number'),f=>d.cards.push([f.n,+f.v,0]))}
function payCard(i){let c=d.cards[i];if(!c[2])return toast('Fatura em dia');modal('Pagamento fictício',brl(c[2]),()=>{d.tx.unshift(['Fatura '+c[0],-c[2]]);d.money-=c[2];c[2]=0})}
function resetLab(){if(previewMode)return location.reload();modal('Reiniciar demonstração','Substituir todos os dados fictícios e rascunhos deste mock pelos valores iniciais?',()=>{persist=()=>{};localStorage.removeItem(dbKey);location.replace(location.pathname+'?reset='+Date.now()+'#/hoje')})}
function download(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));a.download='perfil-demo.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
function installApp(){if(installEvent){installEvent.prompt();installEvent=null}else toast('Use o menu do navegador em HTTPS ou localhost.')}
let cacheState='Abra via HTTPS ou localhost'
if(!previewMode&&location.hostname!=='appassets.androidplatform.net'&&'serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{cacheState='Pronto para uso offline';if($('cache'))$('cache').textContent=cacheState}).catch(()=>{cacheState='Indisponível';if($('cache'))$('cache').textContent=cacheState})
window.addEventListener('pagehide',persist)
document.addEventListener('input',e=>{if(e.target.tagName==='TEXTAREA')persist()})
document.addEventListener('click',()=>queueMicrotask(persist))
window.addEventListener('online',chrome);window.addEventListener('offline',chrome)
fromHash()





if(previewMode)window.previewScreen=n=>{if(keys.includes(n))go(n)}
