// Activity context takes priority over venue names and broad calendar tags.
// Reviewed source paths cover listings whose short summaries omit their activity.
const reviewed = [
 ['www.visitjacksonville.com','/events/hamilton/','theater_dance','Broadway musical; verified against FSCJ Artist Series'],
 ['www.visitjacksonville.com','/events/ragtime/','theater_dance','Musical production; verified against organizer listing'],
 ['www.visitstaugustine.com','/event/beartooth','concerts','Official event page identifies the band and concert'],
 ['www.visitstaugustine.com','/event/matteo-bocelli','concerts','Official event page identifies singer-songwriter concert'],
 ['www.visitstaugustine.com','/event/tommy-emmanuel-0','concerts','Official event page identifies guitar concert'],
 ['www.visitstaugustine.com','/event/tommy-emmanuel-ponte-vedra-concert-hall','concerts','Official event page identifies guitar concert']
];
export function refineEventCategories(event,labels) {
 const title=String(event.title||''),description=[event.description,event.classification_details?.description].filter(Boolean).join(' ');
 const tags=event.source_tags||[],official=event.source_categories||[];
 const cats=new Set(event.categories||[]),evidence={...event.classification_evidence};let primary=event.category;
 const add=(cat,why)=>{cats.add(cat);evidence[cat]=[...(evidence[cat]||[]),why];};
 const drop=cat=>{cats.delete(cat);delete evidence[cat];};
 const choose=(cat,why)=>{add(cat,why);primary=cat;};
 const instruction=/\b(?:class(?:es)?(?:$|\s+(?:at|with|for)\b)|workshops?|lessons?|masterclass)\b/i.test(title)&&!/\b(?:world|first)[ -]class\b|\bclass of\b/i.test(title);
 const stageMusical=/\b(?:musical|ballet|nutcracker)\b/i.test(title)&&!/^the musical box\b/i.test(title);
 const musicContext=event.schedule_scope==='official_performance'||tags.some(t=>/^(?:live performances|live music|performing arts)$/i.test(t))||event.source==='Visit St. Augustine';
 const musicEvidence=/\b(?:symphony|orchestra|saxophon(?:e|ist)|singer[ /-]songwriter|vocalist|guitar(?:ist)?|indie rock band|reggae|folk|blues|americana|tribute band|tribute artist|fingerstyle|for a band|two bands)\b/i.test(description);
 const participatoryDance=/\b(?:swing dance|line danc(?:e|ing)|social dance)\b/i.test(title);
 const realGame=/\b(?:vs\.?|versus|game|match|kickoff|touchdown|league|tournament)\b/i.test(title);
 if (instruction){choose('classes','Instructional activity in event title');drop('concerts');drop('live_music');}
 if (/^make your own\b/i.test(title)&&/\b(?:introduced|introduction|learn|blending|make|hands.on)\b/i.test(description))choose('classes','Hands-on making activity');
 if (/\b(?:guided (?:exploration )?hike|garden walk|nature walk|trail races?|\d+\s*k\b.*\brace)\b/i.test(title))choose('outdoors','Explicit hike, walk or trail activity');
 if (/\b(?:\d+\s*k|marathon|trail races?)\b/i.test(title)&&/\b(?:race|run|trail|marathon)\b/i.test(title)){add('outdoors','Running activity');choose('tournaments','Organized race');}
 if (/\b(?:car (?:meet|show)|cruise[ -]?in|monster trucks?)\b/i.test(title)){choose('special_events','Automotive exhibition or gathering');drop('fishing_watersports');if(!realGame)drop('sports');}
 if (/\b(?:pirate voyage|sailing|regatta|kayak(?:ing)?|paddleboard|boat tour|sunset cruise)\b/i.test(title))add('fishing_watersports','Explicit activity on the water');
 if(/\b(?:surf(?:ing)? (?:contest|competition|and skate event)|surf and skate event)\b/i.test(title+' '+description)){choose('sports','Explicit surf/skate sporting event');add('fishing_watersports','Surfing activity');}
 if (/\b(?:bar hop|pub crawl|bar crawl|rave)\b/i.test(title+' '+description)&&!instruction){choose('social_nightlife','Explicit nightlife activity');if(/\b(?:bar hop|pub crawl|bar crawl)\b/i.test(title+' '+description))add('food_drink','Bar or tasting outing');}
 if (/\b(?:oyster roast|nights of pints|holiday tea|cookie stroll)\b/i.test(title))choose('food_drink','Explicit food or beverage event');
 if (/\b(?:nights of lights|holiday light|tree lighting|menorah lighting|chanukah|hanukkah|christmas tree|christmas in the village|holidays on|walk through bethlehem)\b/i.test(title))choose('special_events','Seasonal celebration');
 if (/\b(?:santa|breakfast with santa|storybook tea|holiday lights?|zoolights|glowing gardens|deck the chairs)\b/i.test(title)){add('family_fun','Explicit family/seasonal activity');if(!instruction)choose(/\bsanta\b/i.test(title)?'family_fun':'special_events','Main seasonal activity');}
 if (/\b(?:vendors|shopping|locally made gifts|student-made (?:gifts|products))\b/i.test(description)&&/\b(?:shopping trail|weihnachtsmarkt|holiday on the farm)\b/i.test(title))choose('pop_up_market','Vendor shopping is the main activity');
 if (/\b(?:history|historical|museum)\b/i.test(description)&&/\b(?:guided tour|studios tours|militia muster|colonial night watch)\b/i.test(title)){
  choose('arts_culture','Historical or museum interpretation');
  if(!/\b(?:screening|movie night|watch (?:a |the )?film)\b/i.test(title+' '+description))drop('film');
 }
 if (/\b(?:artists?|exhibition|galleries|art display)\b/i.test(description)&&cats.has('other'))choose('arts_culture','Explicit art exhibition description');
 if (/\b(?:comedy|comedian|stand[ -]?up)\b/i.test(description)&&!stageMusical&&!/\b(?:film|movie|screening)\b/i.test(title))choose('comedy','Explicit comedy activity');
 // Musical is sometimes a band name, and Football is sometimes a band name.
 const musicalBox=/^the musical box\b/i.test(title)&&official.includes('live_music');
 const namedBand=/^American Football$/i.test(title)&&/\bband\b/i.test(description);
 if(!instruction&&!stageMusical&&!participatoryDance&&(musicalBox||namedBand||musicContext&&musicEvidence)){
  choose('concerts','Music performer evidence outweighs broad title/venue keywords');add('live_music','Music performance');
  if(namedBand)drop('sports');
  if(musicalBox||event.schedule_scope==='official_performance'&&/\b(?:elvis|tribute)\b/i.test(title))drop('theater_dance');
  if(!/\b(?:comedy|comedian|stand.up)\b/i.test(title+' '+description))drop('comedy');
 }
 if(participatoryDance&&!instruction){choose('theater_dance','Participatory dance activity');drop('concerts');drop('live_music');}
 if(/\b(?:magical .{0,12}show|magic show|magician|mind reading)\b/i.test(title+' '+description)&&!stageMusical){choose(event.schedule_scope==='official_performance'?'theater_dance':'special_events','Magic performance');if(!/\b(?:comedy|comedian|stand.up)\b/i.test(title+' '+description))drop('comedy');}
 if(/\b(?:drag queen|drag race|drag show)\b/i.test(title)){choose('theater_dance','Drag stage performance');if(!/\b(?:comedy|comedian|stand.up)\b/i.test(title+' '+description))drop('comedy');}
 if(cats.has('family_fun')&&cats.has('social_nightlife')&&!/\b(?:bar hop|pub crawl|bar crawl|nightclub|karaoke|dj|rave|cocktail|adult|21\+|18\+)\b/i.test(title+' '+description))drop('social_nightlife');
 if(/\barts? open mic\b/i.test(title)){choose('arts_culture','Mixed arts open mic, not a dedicated comedy show');if(!/\b(?:comedy|stand.up) open mic\b/i.test(title))drop('comedy');}
 if(/\bmilitia muster\b/i.test(title)&&/\b(?:18th.century|historic|weapons demonstrations)\b/i.test(description))choose('arts_culture','Historical demonstration');
 if(/\bpecha ?kucha\b/i.test(title)&&/\bpresentations?\b/i.test(description))choose('classes','Public presentation series');
 if(/\bchallenge\b/i.test(title)&&/\bvote for\b/i.test(description))choose('tournaments','Public voting competition');
 if(/\bcoach.*lights tour\b/i.test(title)&&/\bholiday\b/i.test(description))choose('special_events','Seasonal sightseeing outing');
 // Explicit review applies only to the exact official source URL, never a title alone.
 try{const u=new URL(event.source_url);const match=reviewed.find(([host,path])=>u.hostname===host&&u.pathname===path);if(match){choose(match[2],match[3]);if(match[2]==='concerts')add('live_music',match[3]);if(match[2]==='theater_dance'){drop('concerts');drop('live_music');add('arts_culture','Theatrical arts');}}}catch{}
 if(cats.has('arts_culture')&&/\bart.?walk.*\bconcert\b/i.test(title))choose('concerts','Concert within an art walk');
 if(cats.size>1)drop('other');
 if(!cats.size)cats.add('other');
 if(!cats.has(primary))primary=[...cats][0];
 const categories=[primary,...[...cats].filter(c=>c!==primary)];
 return {...event,category:primary,categories,tags:categories.map(c=>labels[c]).filter(Boolean),classification_evidence:evidence,classification_review_required:primary==='other'};
}
