/* Deterministic, local Gujarati narration hints for Bolo-Once.
 * This is a phrase/number parser, not an LLM or clinical decision system.
 * Every returned value is a suggestion and must be checked by the ASHA worker.
 */
(() => {
  "use strict";
  const digitMap = {"૦":"0","૧":"1","૨":"2","૩":"3","૪":"4","૫":"5","૬":"6","૭":"7","૮":"8","૯":"9","०":"0","१":"1","२":"2","३":"3","४":"4","५":"5","६":"6","७":"7","८":"8","९":"9"};
  const NUMBERS = {
    "એક":1,"એકમ":1,"એક":1,"one":1,
    "બે":2,"two":2,"ત્રણ":3,"three":3,"ચાર":4,"four":4,"પાંચ":5,"five":5,
    "છ":6,"છઃ":6,"six":6,"સાત":7,"seven":7,"આઠ":8,"eight":8,"નવ":9,"nine":9,
    "દસ":10,"દશેક":10,"ten":10,"અગિયાર":11,"eleven":11,"બાર":12,"twelve":12,
    "તેર":13,"ચૌદ":14,"પંદર":15,"સોળ":16,"સત્તર":17,"અઢાર":18,"ઓગણીસ":19,
    "વીસ":20,"ત્રીસ":30,"ચાલીસ":40,"પચાસ":50,"સાઠ":60,"સિત્તેર":70,
    "એંસી":80,"એસી":80,"અસી":80,"eighty":80,"નેવું":90,"નવ્વે":90,"ninety":90,
    "સો":100,"hundred":100,
  };
  const NUMBER_KEYS = Object.keys(NUMBERS).sort((a,b)=>b.length-a.length);
  const normalise = (value) => String(value ?? "").toLowerCase().replace(/[૦-૯०-९]/g, c => digitMap[c]).replace(/[;,!?()[\]{}]/g," ").replace(/\s+/g," ").trim();
  const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function findNumber(text) {
    const source = normalise(text);
    const digit = source.match(/(?:^|\s)(\d{1,5}(?:\.\d+)?)(?=\s|$)/);
    if (digit) return { value:Number(digit[1]), token:digit[1], index:digit.index + digit[0].indexOf(digit[1]), end:digit.index + digit[0].indexOf(digit[1]) + digit[1].length };
    for (const key of NUMBER_KEYS) {
      const re = new RegExp(`(?:^|\\s)(${escapeRegExp(key)})(?=\\s|$)`, "u");
      const match = re.exec(source);
      if (match) {
        const start = match.index + match[0].indexOf(match[1]);
        return { value:NUMBERS[key], token:match[1], index:start, end:start+match[1].length };
      }
    }
    return null;
  }
  function segmentAfter(text, labels, limit=90) {
    const source=normalise(text);
    for (const label of labels) {
      const index=source.indexOf(normalise(label));
      if(index>=0) return source.slice(index+normalise(label).length,index+normalise(label).length+limit);
    }
    return "";
  }
  function quantityAfter(text, labels, limit=90) {
    const segment=segmentAfter(text,labels,limit);
    if(!segment)return null;
    const found=findNumber(segment);
    return found?{...found,segment,after:segment.slice(found.end)}:null;
  }
  function numberBeforeUnit(text, unitRegex) {
    const source=normalise(text);
    const unit=unitRegex.exec(source);
    if(!unit)return null;
    const before=source.slice(Math.max(0,unit.index-36),unit.index).trim();
    const tokens=before.split(" ").filter(Boolean);
    for(let count=Math.min(tokens.length,2);count>=1;count--){
      const candidate=tokens.slice(-count).join(" ");
      const parsed=findNumber(candidate);
      if(parsed && parsed.end===candidate.length) return { ...parsed, unit:unit[0], unitIndex:unit.index };
    }
    return null;
  }
  function extractAge(text) {
    const source=normalise(text);
    const options=[
      {unit:"years", re:/(?:વર્ષ|વરસ|વર્ષનું|વર્ષની|વર્ષનો|years?|yrs?)/u, factor:12},
      {unit:"months", re:/(?:મહિના|મહિને|માસ|months?|મહિનાનું)/u, factor:1},
      {unit:"days", re:/(?:દિવસ|દિવસનું|days?)/u, factor:1/30},
    ];
    for(const option of options){
      const parsed=numberBeforeUnit(source,option.re);
      if(parsed && parsed.value>=0 && parsed.value<=120){
        const label=`${parsed.value} ${option.unit}`;
        return { value:parsed.value, unit:option.unit, label, approximateMonths:parsed.value*option.factor };
      }
    }
    return null;
  }
  function extractHouseholdMention(text) {
    const source=String(text||"");
    const gu=source.match(/([\u0A80-\u0AFF]{2,}(?:બેન|ભાઈ)?)ના\s*(?:ત્યાં|ઘરે)/u)
      || source.match(/([\u0A80-\u0AFF]{2,}(?:બેન|ભાઈ)?)[ની]\s*(?:ત્યાં|ઘરે)/u);
    if(gu)return gu[1];
    const latin=source.match(/\b([A-Z][a-z]{2,}(?:\s+ben)?)\s+(?:na\s+tya|na\s+ghare)\b/i);
    return latin?latin[1]:null;
  }
  function explicitAnswer(source, positive, negative) {
    const yes=positive.some(p=>source.includes(normalise(p)));
    const no=negative.some(p=>source.includes(normalise(p)));
    if(no && yes) return "uncertain";
    if(no)return "no";
    if(yes)return "yes";
    return null;
  }
  function extract(text) {
    const source=normalise(text);
    const suggestions={}; const detected=[]; const warnings=[];
    const temp=quantityAfter(source,["તાપમાન","temperature","ટેમ્પરેચર"]);
    if(temp){
      let value=temp.value; const after=temp.after;
      const celsius=/(?:સેલ્સિયસ|celsius|ડિગ્રી સે)/u.test(after);
      const fahrenheit=/(?:ફોરનહીટ|ફેરનહીટ|fahrenheit|ફેરનહાઇટ|°f|\bf\b)/u.test(after);
      let unit=celsius?"°C":fahrenheit?"°F":"unit not stated";
      if(celsius){ value=Math.round((value*9/5+32)*10)/10; unit="°C converted to °F"; }
      suggestions.temperature_f=value;
      detected.push({field:"temperature_f",label:"Temperature",value:`${temp.value} ${unit}`,source:temp.token,confidence:fahrenheit||celsius?"medium":"low"});
      if(!fahrenheit&&!celsius) warnings.push("Temperature unit was not clearly spoken. Confirm °F or °C before saving.");
      if(value<90||value>105) warnings.push("The spoken temperature is outside the common demo review range. Check the original thermometer reading carefully; do not rely on speech recognition.");
    }
    const weight=quantityAfter(source,["વજન","weight"]);
    if(weight){
      const unitText=weight.after;
      const kilo=/(?:કિલો|કિલોગ્રામ|કિલો ગ્રામ|કિલોગ્રામ|\bkg\b|કિગ્રા)/u.test(unitText);
      const gram=/(?:ગ્રામ|grams?|\bg\b)/u.test(unitText);
      const grams=kilo?weight.value*1000:weight.value;
      if(kilo||gram||(grams>=300&&grams<=10000)){
        suggestions.weight_g=Math.round(grams);
        detected.push({field:"weight_g",label:"Weight",value:kilo?`${weight.value} kg → ${Math.round(grams)} g`:gram?`${weight.value} g`:`${weight.value} (unit inferred as g)`,source:weight.token,confidence:kilo||gram?"medium":"low"});
        if(!kilo&&!gram)warnings.push("Weight unit was not spoken. The numeric value was treated as grams only as a tentative suggestion.");
      } else warnings.push("The spoken weight could not be safely converted. Check the unit and enter the measured value manually.");
    }
    const age=extractAge(source);
    if(age){suggestions.child_age_reported=age.label;detected.push({field:"child_age_reported",label:"Age heard",value:age.label,source:age.label,confidence:"medium"});}
    const childAnswer=explicitAnswer(source,
      ["બાળક હાજર હતું","બાળક હાજર છે","બાળક મળ્યું","બાળક છે","child available","child was present"],
      ["બાળક હાજર નથી","બાળક હાજર નહોતું","બાળક મળ્યું નથી","બાળક મળ્યું નહીં","બાળક નહોતું","બાળક નથી","child not available"]);
    if(childAnswer && childAnswer!=="uncertain"){suggestions.child_available=childAnswer;detected.push({field:"child_available",label:"Child present",value:childAnswer==="yes"?"Yes":"No",source:"presence phrase",confidence:"medium"});}
    const breast=explicitAnswer(source,
      ["માત્ર માતાનું દૂધ","ફક્ત માતાનું દૂધ","માત્ર સ્તનપાન","exclusive breastfeeding","exclusively breastfed"],
      ["માત્ર માતાનું દૂધ નથી","માત્ર સ્તનપાન નથી","સ્તનપાન કરાવતું નથી","not exclusively breastfed"]);
    if(breast && breast!=="uncertain"){suggestions.breastfed=breast;detected.push({field:"breastfed",label:"Exclusive breastfeeding",value:breast,source:"explicit exclusive-feeding phrase",confidence:"low"});}
    const every2=explicitAnswer(source,["દર બે કલાકે","દર બે કલાક","દર ૨ કલાકે","દર 2 કલાકે","every two hours"],["દર બે કલાકે નથી","દર બે કલાક નથી","every two hours નહીં"]);
    if(every2 && every2!=="uncertain")suggestions.feed_2h=every2;
    const night=explicitAnswer(source,["રાત્રે દૂધ પીવે","રાત્રે પણ દૂધ","રાત્રે સ્તનપાન","fed at night"],["રાત્રે દૂધ નથી","રાત્રે પીવડાવતી નથી","not fed at night"]);
    if(night && night!=="uncertain")suggestions.feed_night=night;
    const urine=explicitAnswer(source,["છ થી આઠ વાર પેશાબ","૬ થી ૮ વાર પેશાબ","છ થી આઠ વખત પેશાબ","6 to 8 urinations"],["છ થી આઠ વાર પેશાબ નથી","6 to 8 urinations નથી"]);
    if(urine && urine!=="uncertain")suggestions.urine=urine;
    const gain=explicitAnswer(source,["વજન વધ્યું","વજનમાં વધારો","weight gain"],["વજન વધ્યું નથી","વજનમાં વધારો નથી","વજન નથી વધ્યું","no weight gain"]);
    if(gain && gain!=="uncertain")suggestions.weight_gain=gain;
    const householdMention=extractHouseholdMention(text);
    if(householdMention)detected.push({field:"household",label:"Household named",value:householdMention,source:householdMention,confidence:"low"});
    const counselling=[];
    if(["સ્તનપાન વિશે સમજાવ્યું","સ્તનપાન અંગે સમજાવ્યું","breastfeeding counselling"].some(p=>source.includes(normalise(p))))counselling.push("Exclusive breastfeeding");
    if(["ભૂખના સંકેત","feeding cues"].some(p=>source.includes(normalise(p))))counselling.push("Feeding cues");
    if(["હાથ ધોવા","હાથ ધોવાની","હાથ ધોવાનું","hand washing"].some(p=>source.includes(normalise(p))))counselling.push("Hand washing");
    if(["કાંગારૂ","kangaroo mother care","કે એમ સી"].some(p=>source.includes(normalise(p))))counselling.push("Kangaroo mother care");
    if(["ગરમ રાખવા","બાળકને ગરમ","લપેટવા","newborn wrapping"].some(p=>source.includes(normalise(p))))counselling.push("Newborn wrapping / warmth");
    if(["આગામી મુલાકાત","આગળની મુલાકાત","follow up","ફરી મુલાકાત"].some(p=>source.includes(normalise(p))))counselling.push("Follow-up visit schedule");
    if(counselling.length)suggestions.counselling=counselling;
    if(age && age.approximateMonths>2)warnings.push(`The narration says ${age.label}. This screen is configured for newborn visits; verify that the correct form and child profile are selected.`);
    if(householdMention)warnings.push(`The narration mentions ${householdMention}. Confirm the matching household before saving; a spoken name must not be used as a unique identity by itself.`);
    return {suggestions,detected,householdMention,age,warnings};
  }
  window.BoloNarrationExtractor={extract,normalise,findNumber,extractAge,extractHouseholdMention};
  if(typeof module!=="undefined"&&module.exports)module.exports=window.BoloNarrationExtractor;
})();
