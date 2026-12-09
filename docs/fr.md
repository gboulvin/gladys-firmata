# Firmata

Pilotez depuis Gladys des cartes Arduino qui exécutent Firmata : interrupteurs, sorties PWM, entrées numériques et entrées analogiques. Tout reste sur votre réseau local.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Firmata** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Préparer la carte

L'intégration parle Firmata en **TCP** (port 3030 par défaut). Téléversez sur la carte l'exemple `StandardFirmataEthernet` ou `StandardFirmataWiFi` de la [bibliothèque Firmata](https://github.com/firmata/arduino). Une carte branchée en USB n'est pas joignable directement (l'intégration tourne dans un bac à sable sans accès aux ports série) : exposez-la sur le réseau avec un pont série-TCP comme `ser2net` ou `socat`. Une carte n'accepte qu'une connexion à la fois : fermez les autres clients Firmata.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Adresse de la carte** et **port TCP** ;
- **Interrupteurs** : broches numériques pilotées en marche/arrêt (ex. `13, 7`) ;
- **Sorties PWM** : broches compatibles PWM, pilotées en niveau de 0 à 100 % ;
- **Entrées numériques** : broches à surveiller (boutons, contacts), avec pull-up interne en option ;
- **Entrées analogiques** : numéros de voies (`0` pour A0), lues de 0 à 1023.

Une broche présente dans plusieurs listes garde son premier rôle (interrupteur, puis PWM, puis entrée). **Tester la connexion** vérifie que la carte répond. Enregistrez, puis ajoutez les broches depuis l'onglet **Découverte** : elles forment un seul appareil, « Firmata board », avec une caractéristique par broche. Une seule carte par installation est prise en charge.

## Utilisation

Les interrupteurs et sorties PWM se pilotent depuis les tableaux de bord et les scènes. Les entrées se mettent à jour en temps réel ; une lecture analogique est envoyée quand elle varie de plus de 2 points (au plus une fois par seconde, et au moins une fois par minute tant qu'elle change). Si la carte se déconnecte, l'intégration réessaie toutes les 5 à 60 secondes et réapplique les broches.

## Scènes et tableaux de bord

- **Déclencheurs** : _Entrée numérique modifiée_ (filtre par broche et nouveau niveau ; variables `pin` et `state`) et _Connexion de la carte modifiée_ (variable `state` : `connected` ou `disconnected`).
- **Actions** : _Piloter une sortie numérique_, _Régler un niveau PWM_ (0 à 100 %) et _Reconnecter la carte_ ; chacune renvoie `done`.
- **Widget** _Carte Firmata_ : connexion et firmware, tuiles en direct des premières broches et bouton **Reconnecter**.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-firmata/issues).
