# Expansion plan (owner's design, 2026-12-13)

Build this **after the core gameplay port is working on screen** (needs, jobs, build/buy, CAS, save/load, mini-games).
Follow the build order at the end of this file.

## What the game already has (as of this note)
- One neighbourhood ("Magnolia Springs" in the legacy version) with lot types: home, gym, nightclub, park, café, clothing boutique, library, bar/lounge, and more (`LOT_TYPES` in `game/data/legacy_data.json`). Travel by taxi or car.
- 15 careers, 10 levels each, **no branches yet** (`CAREERS`): culinary, tech, business, athlete, entertainer, artist, doctor, police, writer, science, astronaut, gamer, barista, fast food, retail.
- 18 mini-games (`scripts/ui/minigame.gd`), including `shift` (work shift) and `date`.
- Relationships, pets, clubs, aging, rewards and services exist from the legacy port. Check how deep each one goes before extending it.

---

## Neighbourhoods

1. **Rosewood Heights** (suburbs). Family homes, a school, a park with a playground, a vet, a grocery store and a community pool. Jobs: teacher, vet, school principal, store clerk.
2. **Downtown Lumière** (big city). Apartments, penthouses, office towers, a hospital, a police station, a courthouse, a mall and a nightclub. Jobs: business, law, doctor, police, tech, journalist.
3. **Coral Bay** (beach town). Beach houses, a boardwalk, a pier for fishing, a surf shop, a seafood restaurant and a lifeguard tower. Jobs: lifeguard, chef, fisher, marine biologist, bartender.
4. **Old Town** (artsy historic quarter). Brick terraces, a café, a gallery, a bookshop, a theatre, a music venue and a tattoo parlour. Jobs: artist, writer, musician, actor, barista, tattoo artist.
5. **Willow Creek Farms** (countryside). Farmhouses, fields, stables, a farmers' market and a lake. Jobs: farmer, gardener, baker, horse trainer.
6. **Silver Peak** (upscale hills). Mansions, a country club, a golf course, a spa, a luxury car dealer and a fine-dining restaurant. Jobs: real estate agent, fashion designer, influencer, stylist.
7. **Tech Park** (modern business district). Labs, a startup hub, a gym, a co-working space and a university campus. Jobs: engineer, scientist, game developer, professor.
8. **Harbor District** (gritty industrial edge). Lofts, a garage, a warehouse, a dive bar, a boxing gym and a night market. Jobs: mechanic, firefighter, boxer, DJ, a secret criminal career.

## Jobs and how you can do them

Each career has about 10 levels, splitting into two branches around level 5. For example, Medicine splits into Surgeon or Research, and Business into Executive or Entrepreneur. Every promotion raises pay and unlocks new outfits, items or abilities.

Ways to work:
- **Send them off to work.** The sim goes to the job off-screen, and their mood and skills affect how well they perform.
- **Go to work with them.** You play the shift as a mini-game, which counts for more.
- **Work from home or freelance.** Writing, painting, coding, streaming and so on, paid per piece.
- **Run your own business.** A café, salon, shop or vet clinic: hire staff, set prices, upgrade it.
- **Side hustles.** Selling garden produce, busking, odd jobs, gigs.

Promotions depend on skill levels, performance, work friendships, completing daily tasks, and sometimes a promotion event or mini-game. You can also be demoted or fired.

## Things to buy
- **Furniture and décor:** full build/buy catalogue, with styles that unlock as you progress.
- **Cars:** from a beater to a luxury car, with upgrades and paint colours. A better car means faster travel and more status.
- **Pets:** dogs, cats, small pets, and horses on farms. Adopt them, then train them and buy them food and toys.
- **Food and drink:** groceries for cooking, takeaway, restaurants, a café, bars and cocktails.
- **Memberships:** gym, country club, spa, streaming services, VIP nightclub entry.
- **Clothes and beauty:** clothing stores, salon visits, tattoos.
- **Big purchases:** new houses, apartments and holiday homes, with mortgage or rent.
- **Bills:** rent, utilities, insurance. A good-credit system could feed into loans.

## Relationships and family
- **Relationship stages:** stranger → acquaintance → friend → good friend → best friend, and a separate romance track. There's also a rivalry/enemy track.
- **Dating:** going on dates is a mini-game with a goal. Date spots across the neighbourhoods include restaurants, the beach at sunset, the cinema, clubs, picnics and stargazing. There's also a dating app on the phone.
- **Commitment:** going steady → moving in → engagement (proposal event) → wedding. The wedding has a venue, guests, outfits, a cake and its own events. Divorce or break-ups come with drama.
- **Intimacy:** handled The Sims' way, as an implied "WooHoo" that fades out or happens under the covers, with nothing explicit shown. It affects mood and relationships and can lead to pregnancy. Keeps the game within app-store content rules.
- **Children:** pregnancy, then baby, toddler, child, teen, adult and elder. Kids have their own needs, school, homework, skills and personality traits inherited from their parents.
- **Family events:** birthdays, graduations, first day of school, a teen's first date, retirement, funerals.

## Random events (each pops up with choices, Sims-style)
Example: "Your neighbour's dog dug up your garden. Confront them, laugh it off, or adopt the dog?" Each choice has different outcomes.

- **Everyday chaos:** kitchen fire while cooking; toilet overflows; power goes out mid-date; a raccoon gets into the trash.
- **Social:** your ex shows up at your wedding; a neighbour gossips about your sim; a surprise party; a stranger slaps your sim after confusing them for someone else.
- **Luck:** winning the lottery; finding money on the street; inheriting a mansion from an unknown relative; being picked for a TV game show.
- **Work:** the boss is in a terrible mood; an office prank goes wrong; a big client arrives unexpectedly; stuck in the lift with your crush.
- **Pets:** the dog eats your homework; the cat brings home a "gift"; the pet runs away and you search the neighbourhood.
- **Weird:** UFO sighting; a ghost in an old Old Town house; a celebrity moves in next door; a flash mob downtown.
- **Neighbourhood:** seasonal festivals (summer beach party, harvest fair, Halloween, winter lights); block parties; a storm floods the street.
- **Life milestones:** twins; pregnancy cravings sending you on late-night food runs; an embarrassing moment at graduation; a midlife crisis that has your sim buying a sports car.

## World and nature (owner's addition)

### Terrain shape
- Gentle hills and slopes **outside** the lots. Lots stay flat so building still works, and the land blends smoothly into the slopes at their edges.
- Different landforms per neighbourhood: rolling fields at Willow Creek, dunes and a shoreline at Coral Bay, steep hillsides with views at Silver Peak, a riverbank or canal in Old Town.
- Water: a lake, a beach with animated waves, ponds and streams, using a proper water shader with reflections and shoreline foam.
- Distant backdrop: hills, mountains or a city skyline on the horizon, so the world doesn't just end.

### Ground surfaces
- Blended textures instead of one flat grass: grass, dirt paths, gravel, sand, mud, flowerbeds, and worn patches where people walk.
- Detail along edges: kerbs, drains, cracked pavement, leaves on the ground, puddles after rain.

### Flora
- Grass that sways, drawn as thousands of blades efficiently (GPU instancing), thinned out with distance so the phone keeps up.
- Varied trees for each area: oaks and maples in the suburbs, palms at the beach, pines up in the hills, willows by water.
- Bushes, hedges, wildflowers, reeds, tall grass in fields, crops on farms, potted plants and window boxes in town.
- Seasons (tie in with the festival events): spring blossom, autumn colours with falling leaves, snow in winter.
- Gardening ties in: plants sims grow show visibly on their lot.

### Fauna
- Ambient wildlife: birds that fly off when sims walk near, butterflies, ducks on ponds, squirrels, seagulls at the beach, fireflies at night, fish jumping in the lake.
- Farm animals at Willow Creek: horses, cows, chickens and sheep.
- Event animals: the raccoon in the trash, stray cats and dogs (adoptable), a deer at the edge of the woods.
- Ambient sound to match: birdsong, waves, crickets at night.

### Notes for building it
- Keep a quality toggle for grass density, water reflections, wildlife count and backdrop detail (`LotWorld.set_quality`), so the S22 Ultra keeps a steady frame rate.
- Terrain and water belong with step 3 (neighbourhoods); seasons with step 4 (festival events); farm animals with the Willow Creek neighbourhood and horses.

## Build order
1. Core: jobs, levels and money, plus shopping and bills.
2. Relationships, dating, marriage and children.
3. The neighbourhoods as places you can travel to, one or two at a time.
4. The event system and a growing library of events.
5. Businesses, memberships and extra careers.
