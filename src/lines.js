/* Every voiced line. id -> [speaker, text]. Captions show exactly this text.
   Speakers: nar (narrator), priya, marc, dana, ray, you. */
window.LINES = {
  /* Part A: opening */
  a1: ["nar", "It's a little after six in the morning. The Cedar Narrows fire grew overnight."],
  a2: ["nar", "The night shift has done what it could with the crews it has."],
  a3: ["priya", "We're out of crews. Ops wants forty more people. Two crews of twenty, for fourteen days, delivered to Prince Albert."],
  a3b: ["priya", "I started the request in ROADS last night, but I never got to the resources. It's yours now. I'm going home."],
  a4: ["nar", "You're the duty officer for the day. Before you send Priya's request, watch one go through from start to finish."],

  /* Part B: watch */
  b1: ["nar", "This is the home page in ROADS. Requests your agency makes are listed here, with their status on the right."],
  b2: ["nar", "First, check this switch. Receiving shows the requests you make. Lending shows requests from other agencies."],
  b3: ["nar", "Start a new request. Your agency's own reference number goes here, so you can match it to your own records."],
  b4: ["nar", "Choose the request type. This one is for personnel."],
  b5: ["nar", "Requested By is you. Add a phone number where CIFFC can reach you if they have questions."],
  b6: ["nar", "The contacts are optional. They matter when a request will still be open after your shift ends."],
  b7: ["nar", "Now the resources. Choose the sub-category, Crew, and then the item."],
  b8: ["nar", "Crew size fills in for you. It's five for an initial attack crew, and twenty for the others."],
  b9: ["nar", "Quantity is the number of crews, not the number of people. Here it's one crew of twenty."],
  b10: ["nar", "Choose where the crew should be delivered and when. Duration starts at fourteen days, and you can change it."],
  b11: ["nar", "Save keeps a draft that only your agency can see. Submit sends the request to CIFFC."],
  b12: ["nar", "ROADS confirms it and gives you a request number. Next, a CIFFC duty officer checks it and sends it out to other agencies."],

  /* Part C: try */
  c0: ["nar", "Your turn. Start with a small one: one initial attack crew. I'll guide you one step at a time."],
  c1: ["nar", "Make sure the switch says Receiving, then start a new request."],
  c2: ["nar", "Add a reference number, then choose the request type."],
  c3: ["nar", "Choose the sub-category and the item for one initial attack crew."],
  c4: ["nar", "Check the crew size, then set the quantity."],
  c4ok: ["nar", "Crew size filled in as five. A quantity of one means one crew of five people."],
  c5: ["nar", "Choose the delivery location and the arrival date. Leave the duration at fourteen days."],
  c6: ["nar", "Save it as a draft first, then submit it."],
  c7: ["nar", "That's one sent with help. Now Priya's request, on your own."],

  /* Part D: do */
  d0: ["nar", "From here, there are no step prompts. Priya's note is in the corner if you need it, and the clock moves as the day goes on."],
  d1: ["nar", "Six forty. Open the draft Priya started, and finish it."],
  d1lend: ["nar", "The switch is on Lending, so you're looking at other agencies' requests. Priya's draft is under Receiving."],

  d1call: ["marc", "Morning, it's Marc at CIFFC. I'm looking at your request, RR-118."],
  d1c800: ["marc", "It's asking for eight hundred people. Is that right?"],
  d1c400: ["marc", "It's asking for four hundred people. Is that right?"],
  d1cx: ["marc", "The numbers don't add up to the forty people your note mentions. Can you check it for me?"],
  d1you: ["you", "No, sorry. It should be two crews of twenty. I'll send you a change request now."],
  d1marc2: ["marc", "Perfect. Open the request and use Change Request, and I'll fix it before it goes out."],
  d1fb: ["nar", "Quantity is the number of crews. Crew size is the number of people in each crew. Two crews of twenty is quantity two, size twenty."],

  d2: ["nar", "Before you send it: your shift ends at six tonight, and this request will still be open."],
  d2ok: ["nar", "Good. If CIFFC has a question tonight, they'll know to call Tom."],

  d3a: ["dana", "Change of plan. We only need the crews for ten days, not fourteen. Can you fix the request?"],
  d3b: ["nar", "Nine fifteen. The request is already submitted."],
  d3ok: ["nar", "That's the way. You can't edit a submitted request, so you describe the change, and CIFFC updates it."],
  d3cancel: ["marc", "Hi, it's Marc again. You just cancelled RR-118. I had three agencies looking at it. Do you still need those crews?"],
  d3dup: ["marc", "Marc here. I've got two requests from you for the same two crews. Which one do you want me to send out?"],

  d4a: ["nar", "Eleven thirty. Find your request and check its status."],
  d4ok: ["nar", "Right. Shopping means CIFFC has sent it out, and it's waiting on other agencies to reply."],
  d4b: ["nar", "The next afternoon. An order is now listed under Orders, with a red flag."],
  d4ok2: ["nar", "Exactly. A red flag beside your own agency means the next step is yours."],

  d5a: ["nar", "Four twenty in the afternoon. The first crew from Manitoba is on the ground. The second crew's flight is delayed until tomorrow."],
  d5b: ["nar", "Open the order and record what's happened so far."],
  d5bad: ["marc", "Marc again. ROADS shows both crews arrived. Manitoba tells me one of them is still at the airport in Winnipeg."],
  d5ok: ["nar", "Good. Save records the arrivals so far, and it doesn't send any notifications yet."],
  d5c: ["nar", "The next morning, the second crew lands. Finish the arrival confirmation."],
  d5ok2: ["nar", "Both crews are in. Submit sends the arrival confirmation to CIFFC and to Manitoba."],

  /* Optional lending scene */
  e0: ["nar", "Three weeks later, the fire season has moved west. Alberta needs crews, and this time you're the one lending."],
  e1: ["nar", "Alberta asked for one expanded attack crew and two initial attack crews. You have one of each available."],
  e2: ["ray", "Hey, it's Ray at the base. We're packed and ready. Do we head to the airport now?"],
  eok: ["nar", "That's right. Available doesn't mean ordered. Wait until CIFFC notifies you that your crews were selected."],

  /* Debrief */
  z1: ["nar", "That was one request, from a handover note to crews on the ground."],
  z2: ["nar", "Here's how your shift went. Anything you'd like to practise again is one click away."]
};

/* Spoken feedback for wrong choices that are voiced (others are text only). */
window.VOICE_FOR = { you: "Brian" };
