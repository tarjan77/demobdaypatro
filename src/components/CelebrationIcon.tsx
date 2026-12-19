import {Cake,Heart,Star} from 'lucide-react';
import {type EventRecord} from '../lib/calendar';
import {isCelebrationToday} from '../lib/reminders';

type Props={event:EventRecord;date:Date;clock:Date;size?:number;className?:string};

/** Retain the original Lucide icon. Only an occurrence happening today gets festive motion. */
export default function CelebrationIcon({event,date,clock,size=13,className=''}:Props){
 const active=isCelebrationToday(event,date,clock);
 const classes=[className,active?'celebration-icon celebration-'+event.type.toLowerCase():''].filter(Boolean).join(' ');
 const props={size,className:classes,'aria-hidden':true as const};
 if(event.type==='Birthday')return <Cake {...props}>{active&&[7,12,17].map(x=><path key={x} className="celebration-flame" d={`M${x} 1.5q-2 2.3 0 4q2-1.7 0-4Z`}/>)}</Cake>;
 if(event.type==='Anniversary')return <Heart {...props}/>;
 return <Star {...props}/>;
}
