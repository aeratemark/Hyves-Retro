Hyves Retro 2011 (Firefox-add-on)
Geeft de huidige versie van hyves.nl (2026) weer in de vertrouwde vormgeving van Hyves uit 2011.
Werking

* De nieuwe Hyves is gebouwd met Kotlin en WebAssembly en tekent de interface rechtstreeks op een canvas. Daardoor kan de bestaande pagina niet op de gebruikelijke manier worden aangepast met CSS. De add-on bouwt daarom een eigen interface op.
* inject.js wordt geladen voordat de Hyves-app start. Het script onderschept de Authorization: Bearer …-header die de app meestuurt met verzoeken aan api.hyves.nl. Het toegangstoken wordt zelf versleuteld opgeslagen in localStorage. Door de header te onderscheppen kan de add-on het token op een eenvoudige manier uitlezen. Je wachtwoord wordt hierbij niet uitgelezen of opgeslagen.
* content.js gebruikt het verkregen token om dezelfde API aan te spreken en de alternatieve interface op te bouwen.


De API-responses zijn nog niet volledig in kaart gebracht. Daarom gebruikt content.js de functie pick() om op basis van veelvoorkomende veldnamen de juiste gegevens te vinden.
Via API-verkenner in de add-on kun je de daadwerkelijke responses bekijken (onderin de pagina). Daarmee kunnen de gebruikte veldnamen verder worden gecontroleerd enzo.
Installatie (testversie)





**Installatie**

Download de .xpi via de Releases-pagina.

Open het bestand in Firefox en bevestig de installatie.

Ga naar hyves.nl en log in. Zodra de app haar eerste API-verzoek doet, verschijnt de 2011-interface.

Voor ontwikkelaars: laad manifest.json via about:debugging in Firefox
Voortgang
Gereed:

* Bovenbalk en navigatie
* Startpagina en vriendenupdates
* Het invoerveld 'Wat doe je?'
* Basisprofiel
* API-verkenner

Nog te ontwikkelen:

* Krabbels
* Vriendenlijst
* Foto's
* Hyves (groepen)
* Respect geven en krabbels plaatsen
* Habbo Hotel  als widget (connect naar private server die hyves API als auth gebruikt)
* Runescape als widget (connect naar private server die hyves API als auth gebruikt)
* Makkelijkere manier om flash games als widgets te hebben
* Andere  potentiële widgets die cool zijn maar waar mijn hoofd te poep voor is om ze te bedenken

Dit is meuk waar ik zelf aan was begonnen, een week of 2 werk in had gestopt, en vervolgens Claude begon te bestaan die het vervolgens in 1 minuut heeft afgemaakt. Vrij pijnlijk en deprimerend. Maar goed, zo gaat dat blijkbaar in het leven.
