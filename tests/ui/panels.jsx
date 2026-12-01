import DecemberGoodStartSummary from '../../src/components/DecemberGoodStartSummary';
import {calculateDecemberGoodStart} from '../../src/decemberGoodStartPolicy';
import EmployeeQualityReviewPanel from '../../src/components/EmployeeQualityReviewPanel';
import React from 'react';
import {createRoot} from 'react-dom/client';
import TodayWorkCard from '../../src/components/TodayWorkCard';
import SalesExpensePanel from '../../src/components/SalesExpensePanel';
import PolicyVersionNotice from '../../src/components/PolicyVersionNotice';
import {feedbackBridge} from '../../src/feedback';
import '../../src/index.css';
const won=value=>`${Number(value).toLocaleString()}원`;
function Fixture(){
 const [message,setMessage]=React.useState('');
 const [goodStartCount,setGoodStartCount]=React.useState(4);
 React.useEffect(()=>{feedbackBridge.toast=x=>setMessage(x.message);feedbackBridge.confirm=async()=>true;},[]);
 if(new URLSearchParams(location.search).has('good-start')){const rows=Array.from({length:goodStartCount},(_,i)=>['internet500','homeTv'].map((product_type,j)=>({id:`${i}-${j}`,user_id:'u',customer_id:String(i),product_type,source_work_date:'2026-12-01',actual_install_date:'2026-12-31',status:'completed',network_type:'household',internet_plan:'premiumSafe',main_tv_plan:'broadcastPass'}))).flat();return <main className="p-3"><DecemberGoodStartSummary result={calculateDecemberGoodStart(rows)}/><button onClick={()=>setGoodStartCount(3)}>1건 취소</button></main>;}
 if(new URLSearchParams(location.search).has('quality'))return <main className="p-3"><EmployeeQualityReviewPanel month="2026-12" employees={[{id:'employee-test',name:'테스트직원',branch:'테스트매장',active:true},{id:'employee-test-2',name:'두번째직원',branch:'테스트매장',active:true}]}/></main>;
 return <main className="p-4 space-y-4"><PolicyVersionNotice month="2026-10"/><TodayWorkCard userId="fixture" onNavigate={()=>{}} onGoInput={()=>{}} onOpenApprovals={()=>{}}/><SalesExpensePanel userId="fixture" month="2026-09" won={won} fmtInputNumber={String}/><div role="status">{message}</div></main>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
