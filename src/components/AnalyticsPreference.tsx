import {useEffect,useState} from 'react';
import {ANALYTICS_CHANGE,browserAnalyticsDisabled,browserPrivacyControl,saveAnalyticsPreference} from '../lib/analytics';

export default function AnalyticsPreference(){
 const [state,setState]=useState<{disabled:boolean;gpc:boolean}|null>(null),[error,setError]=useState(false);
 useEffect(()=>{
  const update=()=>setState({disabled:browserAnalyticsDisabled(),gpc:browserPrivacyControl()});
  update();
  window.addEventListener(ANALYTICS_CHANGE,update);
  window.addEventListener('storage',update);
  return ()=>{window.removeEventListener(ANALYTICS_CHANGE,update);window.removeEventListener('storage',update)};
 },[]);
 if(!state)return null;
 return <div className="analytics-preference-control">
  <label style={{display:'flex',alignItems:'center',gap:'10px',cursor:state.gpc?'default':'pointer'}}>
   <input type="checkbox" checked={!state.disabled} disabled={state.gpc} onChange={e=>{setError(!saveAnalyticsPreference(!e.target.checked));}}/>
   Allow website analytics
  </label>
  {state.gpc&&<small>Your browser privacy preference disables analytics.</small>}
  {error&&<small role="alert">Unable to save this preference in your browser.</small>}
 </div>;
}
