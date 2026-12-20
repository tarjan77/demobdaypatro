export default function DeletionSkeleton({card=false}:{card?:boolean}){
 return <div className={card?'deletion-panel deletion-skeleton deletion-skeleton-card':'deletion-skeleton'} role="status" aria-label="Loading account status" aria-busy="true">
  {card&&<span className="deletion-placeholder deletion-placeholder-icon" aria-hidden="true"/>}
  <span className="deletion-placeholder deletion-placeholder-title" aria-hidden="true"/>
  <span className="deletion-placeholder deletion-placeholder-line" aria-hidden="true"/>
  <span className="deletion-placeholder deletion-placeholder-line deletion-placeholder-short" aria-hidden="true"/>
  {card&&<span className="deletion-placeholder deletion-placeholder-box" aria-hidden="true"/>}
  <span className="deletion-placeholder deletion-placeholder-button" aria-hidden="true"/>
  {card&&<span className="deletion-placeholder deletion-placeholder-button" aria-hidden="true"/>}
 </div>
}
