// Work on foot: data only. How the steps are found, drawn and counted: encounters.js (Marks). Schema: registerQuest in quests.js.
import { registerQuest } from './quests.js';
const OR='Saint Orlane',TA='The Tangle',PH='Port Haven';
registerQuest({id:'f1',who:'hob',pre:['k1'],t:'The Other Way Down',
  say:["You look like someone who can walk uphill. Good. Somebody is bringing rum over the ridge at night, and none of it is coming to my table.","Follow their path. They drop things, because they drink what they carry. Find out where it ends.","If they are friendly, ask for a bottle. They will not be friendly."],
  end:["Their own cook was selling it? Ha! Never trust a man who tastes everything twice.","Here is your share. I took mine already."],
  steps:[{type:'go',id:'f1a',mark:{kind:'clearing',isl:TA,i:0},t:'Find where the smugglers left the road',see:'Boot prints and an empty bottle. Then another bottle.',prop:'bottles'},{type:'go',id:'f1b',mark:{kind:'overlook',isl:TA,i:0},t:'Follow the trail over the ridge',see:'Smoke below. Somebody is singing, badly.',prop:'bottles'},{type:'den',id:'f1c',mark:{kind:'camp',isl:TA,i:0},n:4,role:'pirate',name:'Smuggler',t:'Break up the smugglers\' camp'}],gold:240,xp:420,gift:{n:'Old Hob deals you better cards. He says'}});
registerQuest({id:'f2',who:'ines',pre:['k1'],t:'Somebody Else\'s Tower',
  say:["The watchtower on this island belongs to the harbor. I know this because I pay for it.","Last week some bandits moved in. They fly their washing from my flagpole.","Ask them to leave. You may use whatever words you like. You may also use a cannon, if you can carry one up there."],
  end:["Empty? And the washing is gone too? Thank you, Captain.","Your pay. I took two gold off for the door."],
  steps:[{type:'go',id:'f2a',mark:{kind:'watchtower',isl:PH,i:0},r:26,t:'Go up to the watchtower',see:'There they are. One of them is wearing a curtain.'},{type:'den',id:'f2b',mark:{kind:'watchtower',isl:PH,i:0},n:5,role:'pirate',gun:1,name:'Bandit',t:'Clear the bandits out of the watchtower'}],gold:260,xp:440});
registerQuest({id:'f3',who:'dessa',pre:['k1'],t:'Professor Pell Is Late',
  say:["A professor called Pell hired me to find him if he got lost. He walked into the tall grass with a map, a parasol and a chest. That was in spring.","His camp should still be there. Start with that.","If you find the professor, be polite. If you find the chest, be quick."],
  end:["The chest! And a note that says 'Gone home by the other road. Tell nobody.' Well. Now I have told you.","He paid me in advance. Here is your half."],
  steps:[{type:'go',id:'f3a',mark:{kind:'camp',isl:TA,i:1},t:'Find Professor Pell\'s old camp',see:'Cold ashes, one teacup, no professor. A trail of teaspoons leads into the grass.',prop:'camp'},{type:'search',id:'f3b',mark:{kind:'clearing',isl:TA,i:1},r:13,t:'Look for the chest in the tall grass',hint:['It is somewhere in here. Walk around and listen for the hinges.','Warm. The grass is flattened here.','You can smell old leather and older tea.'],n_:'Professor Pell\'s chest'}],gold:220,xp:400});
registerQuest({id:'f4',who:'lucia',pre:['k1'],t:'Four Small Fires',
  say:["Along this coast stand three signal fires. In my book there are four. I have written to the capital about it.","They must be lit so that ships find the harbor. The man who does it has a cold. He has had it since August.","Please light them. All three. And if you see the fourth, please write down where."],
  end:["All three burn. I can see them from my desk. It is the first time I have looked out of the window this year.","Your pay, less the stamp. No fourth one? I thought so. I will write again."],
  steps:[{type:'light',id:'f4a',mark:{kind:'brazier',isl:OR,i:0},n:3,t:'Light the signal fires on the coast'}],gold:210,xp:380});
registerQuest({id:'f5',who:'bo',pre:['k1'],t:'The Boar That Ate the Hat',
  say:["Child, there is a boar out in the brush and it has eaten the priest's hat. With the priest nearly still in it.","My cousin went to catch it. Now my cousin lives in a tree.","Bring it down, and I will cook it. Do not stand in front of it. Do not stand behind it either."],
  end:["That is a big one! And look, here is the hat. A good wash and he will never know.","Eat something before you go. That is not a question."],
  steps:[{type:'hunt',id:'boar',mark:{kind:'clearing',isl:OR,i:0},n:1,r:20,t:'Hunt the boar in the brush on Saint Orlane'}],gold:230,xp:420});
registerQuest({id:'f6',who:'dessa',pre:['f3'],t:'Two Good Views',
  say:["I am drawing a new map, and I need someone who does not mind heights. My knees mind them.","Go up to the high places on Saint Orlane and Port Haven and look around. Tell me what you see. If it is only sea, say so, but nicely."],
  end:["Sea, more sea, and one man asleep on a roof. Perfect. That is going on the map.","Here. Buy yourself something with a flat floor."],
  steps:[{type:'go',id:'f6a',mark:{kind:'overlook',isl:OR,i:0},t:'Look out from the heights of Saint Orlane',see:'You can see three ships, two storms and nobody working.'},{type:'go',id:'f6b',mark:{kind:'overlook',isl:PH,i:0},t:'Look out from the heights of Port Haven',see:'Everything looks small from up here. Even your debts.'}],gold:180,xp:320});
