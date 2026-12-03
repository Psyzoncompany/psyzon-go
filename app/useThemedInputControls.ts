"use client";

import { useEffect } from "react";
import "./themed-input-controls.css";

const iso = (date: Date) => `${String(date.getUTCFullYear()).padStart(4,"0")}-${String(date.getUTCMonth()+1).padStart(2,"0")}-${String(date.getUTCDate()).padStart(2,"0")}`;
function day(year: number, month: number, date: number) { const value = new Date(0); value.setUTCFullYear(year,month,date); value.setUTCHours(0,0,0,0); return value; }
const parse = (value: string) => { const full=/^\d{4}-\d{2}$/.test(value)?value+"-01":value;if(!/^\d{4}-\d{2}-\d{2}$/.test(full))return null;const date=new Date(full+"T00:00:00Z");return Number.isFinite(date.getTime())&&iso(date)===full?date:null; };
const fieldType=(control:HTMLInputElement)=>control.getAttribute("type")??control.type;

/** Enhance the existing inputs so form names, validation, refs and React handlers stay intact. */
export default function useThemedInputControls() {
  useEffect(() => {
    const doc=document, host=window;
    if (!("showPopover" in HTMLElement.prototype)) return;
    const calendar=doc.createElement("div"), stepper=doc.createElement("div");
    calendar.className="themed-calendar"; calendar.setAttribute("popover","manual"); calendar.setAttribute("role","dialog"); calendar.setAttribute("aria-label","Escolher data");
    calendar.id=`calendar-${crypto.randomUUID()}`;
    stepper.className="themed-number-stepper"; stepper.setAttribute("popover","manual"); stepper.dataset.controlMotion="off";
    for(const [direction,label] of [[1,"Aumentar"],[-1,"Diminuir"]] as const){
      const button=doc.createElement("button"); button.type="button"; button.dataset.step=String(direction); button.setAttribute("aria-label",label);
      const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg"),path=doc.createElementNS("http://www.w3.org/2000/svg","path");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("width","14");svg.setAttribute("height","14");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","2");path.setAttribute("d",direction>0?"m6 15 6-6 6 6":"m6 9 6 6 6-6");svg.append(path);button.append(svg);stepper.append(button);
    }
    let source: HTMLInputElement|null=null, numeric:HTMLInputElement|null=null;
    let viewed=day(2026,0,1), focused="", savedExpanded:string|null=null, savedControls:string|null=null;
    const today=()=>parse(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bahia"}).format(new Date()))!;
    const input=(target:EventTarget|null)=>target instanceof HTMLInputElement && !target.disabled && !target.readOnly && !target.matches(":disabled") ? target : null;
    const mount=(element:HTMLElement,control:HTMLInputElement)=>(control.closest('dialog,[role="dialog"]')??doc.body).append(element);
    function hideNumber(){ if(stepper.matches(":popover-open"))stepper.hidePopover();stepper.remove();numeric=null; }
    function close(restore=false){
      const previous=source;source=null;
      if(calendar.matches(":popover-open"))calendar.hidePopover();calendar.remove();
      if(previous){
        for(const [name,value] of [["aria-expanded",savedExpanded],["aria-controls",savedControls]] as const){if(value===null)previous.removeAttribute(name);else previous.setAttribute(name,value);}
        if(restore&&previous.isConnected)previous.focus({preventScroll:true});
      }
    }
    function change(control:HTMLInputElement,value:string){
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")?.set;
      setter?.call(control,value);
      control.dispatchEvent(new Event("input",{bubbles:true}));control.dispatchEvent(new Event("change",{bubbles:true}));
    }
    function allowed(date:Date){
      if(!source||!Number.isFinite(date.getTime())||date.getUTCFullYear()<1||date.getUTCFullYear()>9999)return false;
      const value=iso(date).slice(0,fieldType(source)==="month"?7:10), min=parse(source.min),max=parse(source.max);
      if((min&&value<source.min)||(max&&value>source.max))return false;
      const step=source.step==="any"?0:Number(source.step)||1;
      const base=min??parse(source.getAttribute("value")??"")??day(1970,0,1);
      const distance=fieldType(source)==="month"?(date.getUTCFullYear()-base.getUTCFullYear())*12+date.getUTCMonth()-base.getUTCMonth():(date.getTime()-base.getTime())/86400000;
      return !step||Math.abs(distance/step-Math.round(distance/step))<1e-7;
    }
    function place(element:HTMLElement,control:HTMLInputElement){
      const rect=control.getBoundingClientRect(), zoom=element.getBoundingClientRect().width/element.offsetWidth||1;
      if(element===stepper){
        const coarse=host.matchMedia("(pointer:coarse)").matches;
        const width=coarse?68:30;
        element.style.width=width+"px";element.style.height=Math.max(20,(rect.height-6)/zoom)+"px";
        element.style.left=(rect.right/zoom-width-4)+"px";element.style.top=(rect.top+3)/zoom+"px";return;
      }
      const viewport=host.visualViewport,left=viewport?.offsetLeft??0,top=viewport?.offsetTop??0,width=viewport?.width??innerWidth,height=viewport?.height??innerHeight;
      const popupWidth=Math.min(320*zoom,width-16),below=top+height-rect.bottom-12,above=rect.top-top-12;
      const upwards=below<Math.min(element.scrollHeight*zoom,340)&&above>below;
      const maxHeight=Math.max(100,Math.min(420*zoom,upwards?above:below));
      element.style.width=popupWidth/zoom+"px";element.style.maxHeight=maxHeight/zoom+"px";
      element.style.left=Math.max(left+8,Math.min(rect.left,left+width-popupWidth-8))/zoom+"px";
      element.style.top=(upwards?rect.top-Math.min(element.scrollHeight*zoom,maxHeight)-6:rect.bottom+6)/zoom+"px";
    }
    function showNumber(control:HTMLInputElement){
      if(control.closest(".themed-calendar-header"))return;
      if(numeric!==control){hideNumber();numeric=control;stepper.style.cssText="width:30px;visibility:hidden";mount(stepper,control);stepper.showPopover();}
      const value=control.valueAsNumber;
      stepper.querySelector<HTMLButtonElement>('[data-step="-1"]')!.disabled=control.min!==""&&Number.isFinite(value)&&value<=Number(control.min);
      stepper.querySelector<HTMLButtonElement>('[data-step="1"]')!.disabled=control.max!==""&&Number.isFinite(value)&&value>=Number(control.max);
      place(stepper,control);stepper.style.visibility="visible";
    }
    function button(text:string,label:string,action:()=>void){const element=doc.createElement("button");element.type="button";element.textContent=text;element.setAttribute("aria-label",label);element.addEventListener("pointerdown",event=>{event.preventDefault();if(!element.disabled)action();});element.addEventListener("click",event=>{if(event.detail===0&&!element.disabled)action();});return element;}
    function commit(value:string){const control=source;if(!control||(value&&!allowed(parse(value)!)))return;close(true);change(control,value);}
    function render(focusDay=false){
      if(!source)return;
      calendar.replaceChildren();
      const year=viewed.getUTCFullYear(),month=viewed.getUTCMonth(),header=doc.createElement("div");header.className="themed-calendar-header";
      const monthly=fieldType(source)==="month";
      const previous=button("‹",monthly?"Ano anterior":"Mês anterior",()=>{viewed=monthly?day(year-1,month,1):day(year,month-1,1);render();}),next=button("›",monthly?"Próximo ano":"Próximo mês",()=>{viewed=monthly?day(year+1,month,1):day(year,month+1,1);render();});
      previous.disabled=year===1&&month===0||!!source.min&&iso(day(year,month,0))<source.min;
      next.disabled=year===9999&&month===11||!!source.max&&iso(day(year,month+1,1))>source.max;
      const months=doc.createElement("select");months.setAttribute("aria-label","Mês do calendário");
      for(let index=0;index<12;index++){const option=doc.createElement("option");option.value=String(index);option.textContent=new Intl.DateTimeFormat("pt-BR",{month:"long",timeZone:"UTC"}).format(day(2020,index,1));months.append(option);}months.value=String(month);
      months.onchange=()=>{viewed=day(year,Number(months.value),1);render();};
      const yearInput=doc.createElement("input");yearInput.type="number";yearInput.min="1";yearInput.max="9999";yearInput.value=String(year);yearInput.setAttribute("aria-label","Ano do calendário");
      yearInput.onchange=()=>{const number=Number(yearInput.value);if(Number.isInteger(number)&&number>=1&&number<=9999){viewed=day(number,month,1);render();}};
      header.append(previous,months,yearInput,next);calendar.append(header);
      if(monthly){
        header.dataset.mode="month";months.hidden=true;
        previous.disabled=year===1||!!source.min&&iso(day(year-1,11,1)).slice(0,7)<source.min;next.disabled=year===9999||!!source.max&&iso(day(year+1,0,1)).slice(0,7)>source.max;
        const grid=doc.createElement("div");grid.className="themed-calendar-grid";grid.dataset.mode="month";grid.setAttribute("role","grid");grid.setAttribute("aria-label",String(year));
        let row:HTMLDivElement|null=null;
        for(let index=0;index<12;index++){if(index%3===0){row=doc.createElement("div");row.setAttribute("role","row");grid.append(row);}const date=day(year,index,1),value=iso(date).slice(0,7),label=new Intl.DateTimeFormat("pt-BR",{month:"long",timeZone:"UTC"}).format(date),cell=button(label,label+" de "+year,()=>commit(value));cell.dataset.date=value;cell.setAttribute("role","gridcell");cell.setAttribute("aria-selected",String(value===source!.value));cell.disabled=!allowed(date);cell.tabIndex=value===focused?0:-1;row!.append(cell);}calendar.append(grid);
        const footer=doc.createElement("div");footer.className="themed-calendar-footer";const now=button("Mês atual","Selecionar mês atual",()=>commit(iso(today()).slice(0,7)));now.disabled=!allowed(today());footer.append(button("Limpar","Limpar data",()=>commit("")),now);calendar.append(footer);place(calendar,source);if(focusDay)calendar.querySelector<HTMLButtonElement>(`[data-date="${focused}"]:not(:disabled)`)?.focus({preventScroll:true});return;
      }
      const weekdays=doc.createElement("div");weekdays.className="themed-calendar-weekdays";
      for(const label of ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"]){const span=doc.createElement("span");span.textContent=label;weekdays.append(span);}calendar.append(weekdays);
      const grid=doc.createElement("div");grid.className="themed-calendar-grid";grid.setAttribute("role","grid");grid.setAttribute("aria-label",new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"}).format(viewed));
      const start=day(year,month,1-viewed.getUTCDay()),now=iso(today());
      let row:HTMLDivElement|null=null;
      for(let index=0;index<42;index++){
        if(index%7===0){row=doc.createElement("div");row.setAttribute("role","row");grid.append(row);}
        const date=day(start.getUTCFullYear(),start.getUTCMonth(),start.getUTCDate()+index),value=iso(date);
        const cell=button(String(date.getUTCDate()),new Intl.DateTimeFormat("pt-BR",{dateStyle:"full",timeZone:"UTC"}).format(date),()=>commit(value));
        cell.dataset.date=value;cell.dataset.outside=String(date.getUTCMonth()!==month);cell.setAttribute("role","gridcell");cell.setAttribute("aria-selected",String(value===source.value));if(value===now)cell.setAttribute("aria-current","date");cell.disabled=!allowed(date);cell.tabIndex=value===focused?0:-1;row!.append(cell);
      }
      calendar.append(grid);
      const footer=doc.createElement("div");footer.className="themed-calendar-footer";
      const nowButton=button("Hoje","Selecionar hoje",()=>commit(iso(today())));nowButton.disabled=!allowed(today());footer.append(button("Limpar","Limpar data",()=>commit("")),nowButton);calendar.append(footer);
      place(calendar,source);
      if(focusDay)calendar.querySelector<HTMLButtonElement>(`[data-date="${focused}"]:not(:disabled)`)?.focus({preventScroll:true});
    }
    function open(control:HTMLInputElement){
      hideNumber();close();source=control;let selected=parse(control.value)??today();if(control.min&&iso(selected).slice(0,fieldType(control)==="month"?7:10)<control.min)selected=parse(control.min)??selected;if(control.max&&iso(selected).slice(0,fieldType(control)==="month"?7:10)>control.max)selected=parse(control.max)??selected;viewed=day(selected.getUTCFullYear(),selected.getUTCMonth(),1);focused=iso(selected).slice(0,fieldType(control)==="month"?7:10);
      savedExpanded=control.getAttribute("aria-expanded");savedControls=control.getAttribute("aria-controls");control.setAttribute("aria-expanded","true");control.setAttribute("aria-controls",calendar.id);
      calendar.style.cssText="width:320px;visibility:hidden";mount(calendar,control);control.focus({preventScroll:true});calendar.showPopover();render();calendar.style.visibility="visible";calendar.querySelector<HTMLButtonElement>(`[data-date="${focused}"]:not(:disabled)`)?.focus({preventScroll:true});
    }
    const observer=new MutationObserver(records=>{if(source&&(!source.isConnected||source.disabled||source.readOnly))close();else if(source&&records.some(record=>record.target===source))render();if(numeric&&(!numeric.isConnected||numeric.disabled||numeric.readOnly))hideNumber();else if(numeric&&records.some(record=>record.target===numeric))showNumber(numeric);});observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:["disabled","readonly","min","max","step"]});
    function pointer(event:PointerEvent){
      const target=event.target as Element;
      if(stepper.contains(target)){event.preventDefault();numeric?.focus({preventScroll:true});return;}
      const control=input(event.target);
      if(control&&(fieldType(control)==="date"||fieldType(control)==="month")){event.preventDefault();if(source!==control)open(control);return;}
      if(source&&!calendar.contains(target)&&!target.closest(".themed-select-menu"))close();
      if(numeric&&numeric!==control)hideNumber();
    }
    function click(event:MouseEvent){
      const control=input(event.target);if(control&&(fieldType(control)==="date"||fieldType(control)==="month")){event.preventDefault();if(!source)open(control);return;}
      const target=(event.target as Element).closest<HTMLButtonElement>("[data-step]");
      if(!target||!stepper.contains(target)||!numeric||target.disabled)return;
      const field=numeric,direction=Number(target.dataset.step),before=field.value;
      try{if(direction>0)field.stepUp();else field.stepDown();}catch{const value=(field.valueAsNumber||0)+direction;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")?.set?.call(field,String(Math.max(field.min===""?-Infinity:Number(field.min),Math.min(field.max===""?Infinity:Number(field.max),value))));}
      const value=field.value;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")?.set?.call(field,before);change(field,value);if(field.isConnected)showNumber(field);
    }
    function keydown(event:KeyboardEvent){
      if(event.defaultPrevented)return;
      if(source){
        if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close(true);return;}
        if(event.key==="Tab"&&event.target===source){calendar.querySelector<HTMLElement>('button:not(:disabled),select')?.focus();event.preventDefault();return;}
        const target=event.target as Element;
        if(target.matches("[data-date]")){
          const current=parse(target.getAttribute("data-date")!)!;
          if(fieldType(source)==="month"&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(event.key)){
            event.preventDefault();event.stopPropagation();const offset=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3,PageUp:-12,PageDown:12}[event.key]??0);const next=day(current.getUTCFullYear(),event.key==="Home"?0:event.key==="End"?11:current.getUTCMonth()+offset,1);if(allowed(next)){focused=iso(next).slice(0,7);viewed=next;render(true);}return;
          }
          let next:Date|null=null;
          if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key))next=day(current.getUTCFullYear(),current.getUTCMonth(),current.getUTCDate()+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key]??0));
          if(event.key==="Home"||event.key==="End")next=day(current.getUTCFullYear(),current.getUTCMonth(),current.getUTCDate()+(event.key==="Home"?-current.getUTCDay():6-current.getUTCDay()));
          if(event.key==="PageUp"||event.key==="PageDown")next=day(current.getUTCFullYear(),current.getUTCMonth()+(event.key==="PageUp"?-1:1),Math.min(current.getUTCDate(),day(current.getUTCFullYear(),current.getUTCMonth()+(event.key==="PageUp"?0:2),0).getUTCDate()));
          if(next){event.preventDefault();event.stopPropagation();if(allowed(next)){focused=iso(next);viewed=day(next.getUTCFullYear(),next.getUTCMonth(),1);render(true);}return;}
        }
      }else{const control=input(event.target);if(control&&(fieldType(control)==="date"||fieldType(control)==="month")&&(event.key==="Enter"||event.key===" "||event.key==="F4"||event.altKey&&event.key==="ArrowDown")){event.preventDefault();event.stopPropagation();open(control);}}
    }
    function focus(event:FocusEvent){const target=event.target as Element,control=input(target);if(control?.type==="number")showNumber(control);else if(numeric&&!stepper.contains(target))hideNumber();if(source&&target!==source&&!calendar.contains(target)&&!target.closest(".themed-select-menu"))close();}
    function over(event:PointerEvent){const control=input(event.target);if(control?.type==="number")showNumber(control);}
    function out(event:PointerEvent){if(numeric&&event.target===numeric&&event.relatedTarget&&!stepper.contains(event.relatedTarget as Node)&&doc.activeElement!==numeric)hideNumber();}
    function scroll(event:Event){if(source&&!calendar.contains(event.target as Node)&&!(event.target as Element)?.closest?.(".themed-select-menu")){const rect=source.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight)close();else place(calendar,source);}if(numeric)place(stepper,numeric);}
    function resize(){if(source)place(calendar,source);if(numeric)place(stepper,numeric);}
    const changed=(event:Event)=>{if(numeric&&event.target===numeric)showNumber(numeric);};
    const print=()=>{close();hideNumber();};
    doc.addEventListener("pointerdown",pointer,true);doc.addEventListener("click",click,true);doc.addEventListener("keydown",keydown,true);doc.addEventListener("focusin",focus,true);doc.addEventListener("pointerover",over,true);doc.addEventListener("pointerout",out,true);doc.addEventListener("input",changed,true);doc.addEventListener("scroll",scroll,true);host.addEventListener("resize",resize);host.visualViewport?.addEventListener("resize",resize);host.addEventListener("beforeprint",print);
    return()=>{observer.disconnect();print();doc.removeEventListener("pointerdown",pointer,true);doc.removeEventListener("click",click,true);doc.removeEventListener("keydown",keydown,true);doc.removeEventListener("focusin",focus,true);doc.removeEventListener("pointerover",over,true);doc.removeEventListener("pointerout",out,true);doc.removeEventListener("input",changed,true);doc.removeEventListener("scroll",scroll,true);host.removeEventListener("resize",resize);host.visualViewport?.removeEventListener("resize",resize);host.removeEventListener("beforeprint",print);};
  },[]);
}
