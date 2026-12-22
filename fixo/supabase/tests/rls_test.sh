#!/bin/bash
D=${PGHOST_DIR:?dossier du socket PostgreSQL local}
Q() { psql -h $D -p 54329 -U postgres -d depaneo -X -q -t -A -v ON_ERROR_STOP=1 "$@"; }
A=$(Q -c "insert into auth.users(email,raw_user_meta_data) values('a@test.fr','{\"full_name\":\"Client A\"}') returning id" | head -1)
B=$(Q -c "insert into auth.users(email) values('b@test.fr') returning id" | head -1)
X=$(Q -c "insert into auth.users(email) values('alex@bornesandco.fr') returning id" | head -1)
pass=0; fail=0
pay() { for r in "$@"; do Q -c "select mark_payment_authorized('$r','pi_test_$r',2500)" >/dev/null; done; }
as() { local uid=$1; shift; Q -c "begin; set local role authenticated; set local request.jwt.claim.sub='$uid'; set local request.jwt.claim.role='authenticated'; $*; commit;" 2>&1; }
expect_ok()  { local name=$1; shift; out=$("$@"); if [ $? -eq 0 ]; then pass=$((pass+1)); echo "OK    $name ${out:+→ $(echo $out|tr '\n' ' ')}"; else fail=$((fail+1)); echo "FAIL  $name (attendu OK) : $out"; fi; }
expect_err() { local name=$1; shift; out=$("$@"); if [ $? -ne 0 ]; then pass=$((pass+1)); echo "OK    $name (refusé : $(echo "$out" | grep -o 'ERROR:.*' | head -1 | cut -c1-80))"; else fail=$((fail+1)); echo "FAIL  $name (attendu REFUS) : $out"; fi; }
expect_eq()  { local name=$1 want=$2; shift 2; out=$("$@" | grep -v '^$' | grep -v BEGIN | grep -v COMMIT | tail -1); if [ "$out" == "$want" ]; then pass=$((pass+1)); echo "OK    $name = $out"; else fail=$((fail+1)); echo "FAIL  $name : attendu $want, obtenu '$out'"; fi; }

echo "--- Profils"
expect_eq  "profil créé à l'inscription (nom repris)" "Client A" Q -c "select full_name from profiles where id='$A'"
expect_ok  "promotion d'Alex en expert depuis l'éditeur SQL" Q -c "update profiles set role='expert', full_name='Alex', company='Bornes&Co', categories='{elec,vmc,borne}', available=true where id='$X'"
expect_err "A ne peut pas se promouvoir expert" as $A "update profiles set role='expert' where id='$A'"
expect_ok  "A modifie son téléphone" as $A "update profiles set phone='0612345678' where id='$A'"
expect_eq  "B ne voit pas le profil de A" 0 as $B "select count(*) from profiles where id='$A'"
expect_eq  "B ne lit pas le profil complet de l'expert" 0 as $B "select count(*) from profiles where id='$X'"
expect_eq  "B voit la fiche publique de l'expert" 1 as $B "select count(*) from public_experts where id='$X'"
expect_eq  "B ne peut pas modifier le profil de A (0 ligne)" 0 as $B "with u as (update profiles set phone='x' where id='$A' returning 1) select count(*) from u"

echo "--- Demandes"
R=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label,details) values('$A','borne','charge','Ma borne ne charge plus','{\"Depuis aujourd’hui\"}') returning id" | grep -E '^[0-9a-f-]{36}$')
R2=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Mon disjoncteur saute') returning id" | grep -E '^[0-9a-f-]{36}$')
[ -n "$R" ] && [ -n "$R2" ] && { pass=$((pass+1)); echo "OK    A crée 2 demandes"; } || { fail=$((fail+1)); echo "FAIL  création demandes"; }
expect_err "A ne peut pas créer une demande au nom de B" as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$B','elec','x','x')"
expect_err "A ne peut pas créer une demande déjà payée" as $A "insert into requests(client_id,category,symptom_id,symptom_label,status) values('$A','elec','x','x','payee')"
expect_err "4 photos refusées" as $A "update requests set photos='{a,b,c,d}' where id='$R'"
expect_ok  "A modifie sa demande en brouillon" as $A "update requests set description='Voyant rouge' where id='$R'"
expect_eq  "B ne voit pas les demandes de A" 0 as $B "select count(*) from requests"
expect_eq  "l'expert ne voit pas les brouillons" 0 as $X "select count(*) from requests"
expect_ok  "serveur : paiement OK → demande en attente" Q -c "update requests set status='en_attente' where id='$R'"
expect_eq  "expert pas encore vérifié : demande payée en borne invisible" 0 as $X "select count(*) from requests where id='$R'"
expect_err "A ne peut pas passer sa demande en terminée" as $A "update requests set status='terminee' where id='$R'"
expect_err "A ne peut plus modifier le texte après paiement" as $A "update requests set description='autre' where id='$R'"
expect_ok  "A annule son autre demande" as $A "update requests set status='annulee' where id='$R2'"
expect_eq  "expert sans attestation validée : borne invisible, rien modifié" 0 as $X "with u as (update requests set status='en_visio', expert_id='$X' where id='$R' returning 1) select count(*) from u"
expect_ok  "éditeur SQL : Alex vérifié (attestation à jour) et administrateur" Q -c "update profiles set is_admin=true, verified_at=now(), rc_pro_expires_on=current_date+365, siret='93441562100010' where id='$X'"
expect_eq  "l'expert vérifié voit la demande payée de sa compétence" 1 as $X "select count(*) from requests where id='$R'"
expect_ok  "l'expert accepte et lance la visio" as $X "update requests set status='en_visio', expert_id='$X' where id='$R'"
expect_eq  "l'expert lit le profil de son client" 1 as $X "select count(*) from profiles where id='$A'"

echo "--- Visio, compte rendu, devis"
expect_ok  "l'expert enregistre l'appel" as $X "insert into calls(request_id,started_at,ended_at) values('$R', now()-interval '8 min', now())"
expect_eq  "durée calculée" 480 Q -c "select duration_seconds from calls where request_id='$R'"
expect_ok  "l'expert rédige le compte rendu" as $X "insert into reports(request_id,expert_id,diagnosis,advice,urgency,needs_intervention) values('$R','$X','Défaut de communication','{Réarmer}','moyenne',true)"
expect_err "A ne peut pas écrire de compte rendu" as $A "insert into reports(request_id,expert_id,diagnosis) values('$R2','$A','x')"
expect_eq  "A lit son compte rendu" 1 as $A "select count(*) from reports where request_id='$R'"
expect_eq  "B ne lit pas le compte rendu de A" 0 as $B "select count(*) from reports"
Qid=$(as $X "update requests set status='devis_demande' where id='$R'; insert into quotes(request_id,expert_id,label,amount_ht_cents) values('$R','$X','Réparation borne',18000) returning id" | grep -E '^[0-9a-f-]{36}$')
[ -n "$Qid" ] && { pass=$((pass+1)); echo "OK    l'expert crée le devis"; } || { fail=$((fail+1)); echo "FAIL  devis"; }
expect_err "B ne peut pas signer le devis de A" as $B "select sign_quote('$Qid')"
expect_eq  "A ne peut pas modifier le montant du devis (0 ligne)" 0 as $A "with u as (update quotes set amount_ht_cents=1 where id='$Qid' returning 1) select count(*) from u"
expect_eq  "…le montant est inchangé" 18000 Q -c "select amount_ht_cents from quotes where id='$Qid'"
expect_ok  "A signe le devis" as $A "select sign_quote('$Qid')"
expect_eq  "demande passée en devis_signe" devis_signe Q -c "select status from requests where id='$R'"
expect_err "le devis ne peut pas être signé deux fois" as $A "select sign_quote('$Qid')"

echo "--- Paiements et notes"
expect_err "A ne peut pas écrire de paiement" as $A "insert into payments(request_id,amount_cents) values('$R',0)"
expect_ok  "serveur : empreinte puis remboursement" Q -c "insert into payments(request_id,stripe_payment_intent_id,amount_cents,status) values('$R','pi_test',2500,'rembourse')"
expect_eq  "A voit son paiement" 1 as $A "select count(*) from payments"
expect_eq  "B ne voit pas le paiement" 0 as $B "select count(*) from payments"
expect_err "A ne peut pas noter une demande annulée" as $A "insert into ratings(request_id,client_id,expert_id,stars) values('$R2','$A','$X',5)"
expect_err "B ne peut pas noter la demande de A" as $B "insert into ratings(request_id,client_id,expert_id,stars) values('$R','$B','$X',1)"
expect_err "6 étoiles refusées" as $A "insert into ratings(request_id,client_id,expert_id,stars) values('$R','$A','$X',6)"
expect_ok  "A note l'expert" as $A "insert into ratings(request_id,client_id,expert_id,stars,comment) values('$R','$A','$X',5,'Top')"
expect_eq  "note moyenne publique" "$X|5.0|1" as $B "select expert_id||'|'||rating||'|'||reviews from expert_ratings"

echo "--- Photos (stockage)"
expect_ok  "A dépose une photo dans son dossier" as $A "insert into storage.objects(bucket_id,name) values('request-photos','$A/$R/1.jpg')"
expect_err "A ne peut pas déposer dans le dossier de B" as $A "insert into storage.objects(bucket_id,name) values('request-photos','$B/x/1.jpg')"
expect_eq  "B ne voit pas la photo de A" 0 as $B "select count(*) from storage.objects"
expect_eq  "l'expert voit la photo" 1 as $X "select count(*) from storage.objects"

echo "--- Prototype : paiement simulé et devis en un clic"
R3=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','vmc','bruit','Ma VMC fait du bruit') returning id" | grep -E '^[0-9a-f-]{36}$')
expect_err "B ne peut pas payer la demande de A" as $B "select simulate_payment('$R3')"
expect_err "paiement simulé refusé à un client (script 13)" as $A "select simulate_payment('$R3')"
expect_err "un client ne peut pas valider lui-même une empreinte" as $A "select mark_payment_authorized('$R3','pi_fake',1)"
expect_ok  "serveur (Stripe) : empreinte acceptée" Q -c "select mark_payment_authorized('$R3','pi_test_$R3',2500)"
expect_eq  "demande en attente" en_attente Q -c "select status from requests where id='$R3'"
expect_eq  "empreinte enregistrée au tarif de l'expert" 2500 as $A "select amount_cents from payments where request_id='$R3'"
expect_err "après paiement, A ne peut toujours pas faire avancer le statut" as $A "update requests set status='terminee' where id='$R3'"
expect_ok  "confirmation en double (app + webhook) sans effet" Q -c "select mark_payment_authorized('$R3','pi_test_$R3',2500)"
expect_eq  "une seule empreinte" 1 Q -c "select count(*) from payments where request_id='$R3'"
expect_err "devis impossible avant la fin de la visio" as $A "select request_quote('$R3')"
expect_ok  "l'expert fait la visio et conclut à une intervention" as $X "update requests set status='en_visio', expert_id='$X' where id='$R3'; insert into reports(request_id,expert_id,diagnosis,needs_intervention) values('$R3','$X','Moteur usé',true); update requests set status='terminee' where id='$R3'"
expect_err "B ne peut pas demander le devis de A" as $B "select request_quote('$R3')"
expect_ok  "A demande un devis en un clic" as $A "select request_quote('$R3')"
expect_eq  "demande en devis_demande" devis_demande Q -c "select status from requests where id='$R3'"

echo "--- Photos de profil"
expect_ok  "l'expert dépose sa photo" as $X "insert into storage.objects(bucket_id,name) values('avatars','$X/photo.jpg')"
expect_err "A ne peut pas déposer dans le dossier de l'expert" as $A "insert into storage.objects(bucket_id,name) values('avatars','$X/x.jpg')"
expect_eq  "A voit la photo de l'expert" 1 as $A "select count(*) from storage.objects where bucket_id='avatars'"

echo "--- RGPD : consentement et suppression de compte"
C=$(Q -c "insert into auth.users(email,raw_user_meta_data) values('c@test.fr','{\"full_name\":\"Client C\",\"terms_version\":\"2026-12-01\"}') returning id" | head -1)
expect_eq  "consentement enregistré à l'inscription" "2026-12-01|true" Q -c "select terms_version||'|'||(terms_accepted_at is not null) from profiles where id='$C'"
expect_err "le client ne peut pas falsifier sa date d'acceptation" as $C "update profiles set terms_accepted_at='2020-01-01' where id='$C'"
expect_ok  "accept_terms enregistre une nouvelle version" as $A "select accept_terms('2026-12-01')"
expect_eq  "…pour A uniquement" "2026-12-01" Q -c "select terms_version from profiles where id='$A'"
expect_err "l'expert ne peut pas supprimer son compte depuis l'app" as $X "select delete_my_account()"
RC=$(as $C "insert into requests(client_id,category,symptom_id,symptom_label) values('$C','elec','x','Demande de C') returning id" | grep -E '^[0-9a-f-]{36}$')
expect_ok  "C supprime son compte" as $C "select delete_my_account()"
expect_eq  "compte Auth supprimé" 0 Q -c "select count(*) from auth.users where id='$C'"
expect_eq  "profil et demandes de C supprimés" "0|0" Q -c "select (select count(*) from profiles where id='$C')||'|'||(select count(*) from requests where client_id='$C')"
expect_eq  "les données de A sont intactes" 3 Q -c "select count(*) from requests where client_id='$A'"

echo "--- Profil public de l'artisan (sans connexion)"
anon() { Q -c "begin; set local role anon; $*; commit;" 2>&1; }
expect_eq  "un visiteur voit l'artisan" "Alex|Bornes&Co" anon "select full_name||'|'||company from public_experts"
expect_eq  "la vue n'expose ni e-mail ni téléphone ni adresse" 0 Q -c "select count(*) from information_schema.columns where table_name='public_experts' and column_name in ('email','phone','address')"
expect_eq  "un visiteur ne lit pas la table profiles" 0 anon "select count(*) from profiles"
expect_eq  "les clients n'apparaissent pas dans la vue" 0 anon "select count(*) from public_experts where id='$A'"
expect_eq  "note moyenne incluse" "5.0|1" anon "select rating||'|'||reviews from public_experts"

echo "--- Mode dégradé : issue de l'appel"
RD=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Coupure test') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RD
expect_ok  "l'expert lance, raccroche puis rappelle (statut repasse en visio)" as $X "update requests set status='en_visio', expert_id='$X' where id='$RD'; update requests set status='terminee' where id='$RD'; update requests set status='en_visio', call_outcome='coupe_rappel' where id='$RD'"
expect_ok  "l'expert propose un nouveau créneau" as $X "update requests set status='en_attente', slot_kind='later', slot_at=now()+interval '1 day', call_outcome='coupe_creneau' where id='$RD'"
expect_ok  "l'expert déclare un remboursement" as $X "update requests set status='remboursee', call_outcome='coupe_rembourse' where id='$RD'"
expect_err "le client ne peut pas écrire l'issue de l'appel" as $A "update requests set call_outcome='abouti' where id='$RD'"
expect_err "valeur d'issue inconnue refusée" as $X "update requests set call_outcome='nimporte' where id='$RD'"

echo "--- Vérification des artisans (candidature, attestation, badge)"
P=$(Q -c "insert into auth.users(email,raw_user_meta_data) values('pro@test.fr','{\"full_name\":\"Paul Artisan\"}') returning id" | head -1)
expect_err "un client ne peut pas se donner le badge lui-même" as $P "update profiles set verified_at=now(), rc_pro_expires_on='2030-01-01' where id='$P'"
expect_err "un client ne peut pas se nommer administrateur" as $P "update profiles set is_admin=true where id='$P'"
expect_ok  "Paul dépose son attestation dans son dossier" as $P "insert into storage.objects(bucket_id,name) values('pro-documents','$P/rc-pro.jpg')"
expect_err "Paul ne peut pas déposer dans le dossier d'un autre" as $P "insert into storage.objects(bucket_id,name) values('pro-documents','$A/rc-pro.jpg')"
expect_err "SIRET mal formé refusé" as $P "insert into pro_applications(user_id,siret,rc_pro_path,rc_pro_expires_on) values('$P','123','$P/rc-pro.jpg',current_date+200)"
expect_err "attestation déjà expirée refusée" as $P "insert into pro_applications(user_id,siret,rc_pro_path,rc_pro_expires_on) values('$P','93441562100010','$P/rc-pro.jpg',current_date-1)"
expect_err "candidature déjà « validée » refusée" as $P "insert into pro_applications(user_id,siret,rc_pro_path,rc_pro_expires_on,status) values('$P','93441562100010','$P/rc-pro.jpg',current_date+200,'validee')"
AP=$(as $P "insert into pro_applications(user_id,full_name,siret,company,trade,categories,insurer,rc_pro_path,rc_pro_expires_on) values('$P','Paul Artisan','93441562100010','Paul Élec','Électricien','{elec}','AXA','$P/rc-pro.jpg',current_date+200) returning id" | grep -E '^[0-9a-f-]{36}$')
[ -n "$AP" ] && { pass=$((pass+1)); echo "OK    Paul envoie sa candidature"; } || { fail=$((fail+1)); echo "FAIL  candidature"; }
expect_err "une seule candidature en attente à la fois" as $P "insert into pro_applications(user_id,siret,rc_pro_path,rc_pro_expires_on) values('$P','93441562100010','$P/rc-pro.jpg',current_date+200)"
expect_eq  "Paul ne peut pas valider sa candidature (0 ligne)" 0 as $P "with u as (update pro_applications set status='validee' where id='$AP' returning 1) select count(*) from u"
expect_err "Paul ne peut pas appeler la validation" as $P "select review_pro_application('$AP', true)"
expect_eq  "A (client) ne voit pas la candidature" 0 as $A "select count(*) from pro_applications"
expect_eq  "A ne voit pas l'attestation" 0 as $A "select count(*) from storage.objects where bucket_id='pro-documents'"
expect_eq  "l'administrateur voit la candidature" 1 as $X "select count(*) from pro_applications where status='en_attente'"
expect_eq  "l'administrateur voit l'attestation" 1 as $X "select count(*) from storage.objects where bucket_id='pro-documents'"
expect_err "refus sans motif impossible" as $X "select review_pro_application('$AP', false, '  ')"
expect_ok  "l'administrateur valide" as $X "select review_pro_application('$AP', true)"
expect_eq  "Paul devient expert vérifié (SIRET, métier, catégories)" "expert|93441562100010|Électricien|{elec}|true" Q -c "select role||'|'||siret||'|'||title||'|'||categories::text||'|'||is_verified_pro(id) from profiles where id='$P'"
expect_err "candidature déjà traitée" as $X "select review_pro_application('$AP', false, 'non')"
expect_eq  "badge visible sans connexion" "t" anon "select verified from public_experts where id='$P'"
expect_eq  "badge d'Alex visible" "t" anon "select verified from public_experts where id='$X'"
RV=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Test badge') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RV
Q -c "update profiles set rc_pro_expires_on=current_date-1 where id='$P'" >/dev/null
expect_eq  "attestation expirée : badge retiré" "f" anon "select verified from public_experts where id='$P'"
expect_eq  "attestation expirée : Paul ne voit plus la demande en électricité" 0 as $P "with u as (update requests set status='en_visio', expert_id='$P' where id='$RV' returning 1) select count(*) from u"
expect_err "Paul ne peut pas prolonger lui-même son attestation" as $P "update profiles set rc_pro_expires_on='2030-01-01' where id='$P'"
AR=$(as $P "insert into pro_applications(user_id,kind,siret,rc_pro_path,rc_pro_expires_on) values('$P','renouvellement','93441562100010','$P/rc-pro-2027.jpg',current_date+365) returning id" | grep -E '^[0-9a-f-]{36}$')
expect_ok  "renouvellement envoyé puis validé" as $X "select review_pro_application('$AR', true)"
expect_eq  "badge rétabli, catégories inchangées" "true|{elec}" anon "select verified||'|'||categories::text from public_experts where id='$P'"
expect_ok  "Paul accepte à nouveau la demande" as $P "update requests set status='en_visio', expert_id='$P' where id='$RV'"
R4=$(as $B "insert into pro_applications(user_id,siret,rc_pro_path,rc_pro_expires_on) values('$B','93441562100010','$B/x.jpg',current_date+30) returning id" | grep -E '^[0-9a-f-]{36}$')
expect_ok  "refus motivé" as $X "select review_pro_application('$R4', false, 'Attestation illisible')"
expect_eq  "B reste client et voit le motif" "client|Attestation illisible" as $B "select (select role::text from profiles where id='$B')||'|'||review_note from pro_applications"

echo "--- Après la visio : problème réglé ? et signalement"
RI=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Signalement test') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RI
expect_err "pas de confirmation avant la visio" as $A "select confirm_resolution('$RI', true)"
expect_err "pas de signalement avant la visio" as $A "insert into request_issues(request_id,client_id,reason,message) values('$RI','$A','non_resolu','Toujours en panne après')"
as $X "update requests set status='en_visio', expert_id='$X' where id='$RI'; insert into calls(request_id,started_at,ended_at) values('$RI', now()-interval '10 min', now()); update requests set status='terminee' where id='$RI'" >/dev/null
expect_err "le client ne modifie pas client_resolved directement" as $A "update requests set client_resolved=true where id='$RI'"
expect_err "B ne confirme pas pour A" as $B "select confirm_resolution('$RI', true)"
expect_ok  "A confirme « réglé »" as $A "select confirm_resolution('$RI', true)"
expect_eq  "réponse et date enregistrées" "true|true" Q -c "select client_resolved||'|'||(client_resolved_at is not null) from requests where id='$RI'"
expect_err "message trop court refusé" as $A "insert into request_issues(request_id,client_id,reason,message) values('$RI','$A','non_resolu','court')"
expect_err "B ne signale pas la demande de A" as $B "insert into request_issues(request_id,client_id,reason,message) values('$RI','$B','non_resolu','Je signale pour un autre')"
expect_err "signalement déjà « remboursé » refusé" as $A "insert into request_issues(request_id,client_id,reason,message,status) values('$RI','$A','non_resolu','Toujours en panne après','rembourse')"
I1=$(as $A "insert into request_issues(request_id,client_id,reason,message) values('$RI','$A','non_resolu','Le disjoncteur saute encore le soir') returning id" | grep -E '^[0-9a-f-]{36}$')
[ -n "$I1" ] && { pass=$((pass+1)); echo "OK    A signale un problème"; } || { fail=$((fail+1)); echo "FAIL  signalement"; }
expect_err "un seul signalement ouvert par demande" as $A "insert into request_issues(request_id,client_id,reason,message) values('$RI','$A','autre','Deuxième signalement identique')"
expect_eq  "B ne voit pas le signalement" 0 as $B "select count(*) from request_issues"
expect_eq  "Paul (artisan non admin) ne voit pas le signalement" 0 as $P "select count(*) from request_issues"
expect_eq  "l'administrateur voit le signalement" 1 as $X "select count(*) from request_issues where status='ouvert'"
expect_eq  "A ne peut pas clore son signalement (0 ligne)" 0 as $A "with u as (update request_issues set status='clos' where id='$I1' returning 1) select count(*) from u"
expect_err "Paul ne peut pas traiter un signalement" as $P "select handle_issue('$I1', true, 'ok')"
expect_err "réponse obligatoire" as $X "select handle_issue('$I1', false, '')"
expect_ok  "l'administrateur rembourse" as $X "select handle_issue('$I1', true, 'Remboursé, désolé pour la gêne.')"
expect_eq  "demande et paiement remboursés" "remboursee|rembourse" Q -c "select r.status||'|'||p.status from requests r join payments p on p.request_id=r.id where r.id='$RI'"
expect_eq  "A voit la réponse" "rembourse|Remboursé, désolé pour la gêne." as $A "select status||'|'||resolution_note from request_issues where id='$I1'"
RO=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','vmc','bruit','Vieille demande') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RO
as $X "update requests set status='en_visio', expert_id='$X' where id='$RO'; insert into calls(request_id,started_at,ended_at) values('$RO', now()-interval '9 days', now()-interval '8 days'); update requests set status='terminee' where id='$RO'" >/dev/null
expect_err "plus de signalement 7 jours après la visio" as $A "insert into request_issues(request_id,client_id,reason,message) values('$RO','$A','non_resolu','Problème revenu après une semaine')"

echo "--- Intervenants : particuliers, compétences, une demande = un intervenant"
L=$(Q -c "insert into auth.users(email,raw_user_meta_data) values('lucie@test.fr','{\"full_name\":\"Lucie Martin\"}') returning id" | head -1)
expect_err "particulier : catégorie électricité refusée" as $L "insert into pro_applications(user_id,applicant_kind,categories) values('$L','particulier','{bricolage,elec}')"
expect_err "particulier : sans compétence refusé" as $L "insert into pro_applications(user_id,applicant_kind) values('$L','particulier')"
expect_err "pro sans SIRET refusé" as $L "insert into pro_applications(user_id,applicant_kind,categories) values('$L','pro','{bricolage}')"
AL=$(as $L "insert into pro_applications(user_id,applicant_kind,full_name,trade,categories) values('$L','particulier','Lucie Martin','Bricoleuse, montage de meubles','{bricolage,menuiserie}') returning id" | grep -E '^[0-9a-f-]{36}$')
[ -n "$AL" ] && { pass=$((pass+1)); echo "OK    Lucie (particulier) envoie sa candidature"; } || { fail=$((fail+1)); echo "FAIL  candidature particulier"; }
expect_ok  "l'administrateur valide Lucie" as $X "select review_pro_application('$AL', true)"
expect_eq  "Lucie : intervenante particulière, sans badge" "expert|particulier|{bricolage,menuiserie}|false" Q -c "select role||'|'||provider_kind||'|'||categories::text||'|'||is_verified_pro(id) from profiles where id='$L'"
expect_eq  "fiche publique : prénom + initiale, pas de badge" "Lucie M.|false|particulier" anon "select full_name||'|'||verified||'|'||provider_kind from public_experts where id='$L'"
expect_err "Lucie ne peut pas s'ajouter l'électricité" as $L "update profiles set categories='{bricolage,elec}' where id='$L'"
expect_ok  "Lucie ajoute la plomberie" as $L "update profiles set categories='{bricolage,menuiserie,plomberie}' where id='$L'"
expect_err "Lucie ne peut pas se déclarer pro" as $L "update profiles set provider_kind='pro' where id='$L'"
Q -c "update profiles set categories='{elec,bricolage}', rc_pro_expires_on=current_date+300 where id='$P'" >/dev/null
RB=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label,contact_phone,contact_email,contact_address) values('$A','bricolage','meuble','Monter une armoire','0611223344','a@test.fr','3 rue des Lilas, 44400 Rezé') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RB
expect_eq  "coordonnées retirées de la demande, étiquette calculée" "||Client A. · Rezé" Q -c "select coalesce(contact_phone,'')||'|'||coalesce(contact_address,'')||'|'||client_label from requests where id='$RB'"
expect_eq  "le client relit ses coordonnées" "0611223344" as $A "select phone from request_contacts where request_id='$RB'"
expect_eq  "Lucie voit la demande libre de sa compétence" 1 as $L "select count(*) from requests where id='$RB'"
expect_eq  "Paul aussi (bricolage)" 1 as $P "select count(*) from requests where id='$RB'"
expect_eq  "Lucie ne voit pas les demandes d'électricité" 0 as $L "select count(*) from requests where category='elec'"
expect_eq  "avant acceptation : pas de coordonnées" 0 as $L "select count(*) from request_contacts where request_id='$RB'"
expect_eq  "avant acceptation : pas de profil client" 0 as $L "select count(*) from profiles where id='$A'"
Q -c "insert into storage.objects(bucket_id,name) values('request-photos','$A/$RB/1.jpg')" >/dev/null
expect_eq  "Lucie voit la photo de la demande libre" 1 as $L "select count(*) from storage.objects where name='$A/$RB/1.jpg'"
expect_err "Lucie ne peut pas attribuer la demande à Paul" as $L "update requests set status='en_visio', expert_id='$P' where id='$RB'"
expect_err "pas de compte rendu avant d'avoir pris la demande" as $L "insert into reports(request_id,expert_id,diagnosis) values('$RB','$L','x')"
expect_ok  "Lucie prend la demande" as $L "update requests set status='en_visio', expert_id='$L' where id='$RB'"
expect_eq  "Paul ne la voit plus" 0 as $P "select count(*) from requests where id='$RB'"
expect_eq  "Paul ne peut plus la prendre (0 ligne)" 0 as $P "with u as (update requests set expert_id='$P' where id='$RB' returning 1) select count(*) from u"
expect_eq  "Paul ne voit plus la photo" 0 as $P "select count(*) from storage.objects where name='$A/$RB/1.jpg'"
expect_eq  "Lucie lit les coordonnées et le profil du client" "0611223344|1" as $L "select (select phone from request_contacts where request_id='$RB')||'|'||(select count(*) from profiles where id='$A')"
expect_eq  "A lit le profil de son intervenante" 1 as $A "select count(*) from profiles where id='$L'"
expect_err "Paul ne peut pas écrire d'appel sur la demande de Lucie" as $P "insert into calls(request_id,started_at,ended_at) values('$RB', now(), now())"
expect_ok  "Lucie enregistre l'appel et le compte rendu" as $L "insert into calls(request_id,started_at,ended_at) values('$RB', now()-interval '5 min', now()); insert into reports(request_id,expert_id,diagnosis) values('$RB','$L','Visser les charnières')"
expect_err "un particulier n'envoie pas de devis" as $L "insert into quotes(request_id,expert_id,label,amount_ht_cents) values('$RB','$L','Pose',5000)"
expect_eq  "l'administrateur voit la demande et les coordonnées" "1|1" as $X "select (select count(*) from requests where id='$RB')||'|'||(select count(*) from request_contacts where request_id='$RB')"
expect_eq  "Lucie ne lit pas le profil de Paul" 0 as $L "select count(*) from profiles where id='$P'"

echo "--- Notifications push (file d'envoi, jetons)"
TL='ExponentPushToken[lucie-111]'; TP='ExponentPushToken[paul-222]'; TA='ExponentPushToken[client-333]'
SR() { Q -c "set role service_role; $*"; }
SR "select count(*) from claim_push_batch()" >/dev/null   # vide la file des tests précédents
expect_err "jeton au mauvais format refusé" as $L "select register_push_token('n-importe-quoi','ios')"
expect_err "un visiteur ne peut pas enregistrer de jeton" Q -c "begin; set local role anon; select register_push_token('$TL','ios'); commit;"
expect_ok  "Lucie, Paul et A enregistrent leur téléphone" bash -c "$(declare -f Q as); D=$D; as $L \"select register_push_token('$TL','ios')\" && as $P \"select register_push_token('$TP','android')\" && as $A \"select register_push_token('$TA','ios')\""
expect_eq  "A ne lit pas les jetons" 0 as $A "select count(*) from push_tokens"
expect_eq  "A ne lit pas la file d'envoi" 0 as $A "select count(*) from push_outbox"
expect_err "A ne peut pas lire les envois" as $A "select * from claim_push_batch()"
expect_err "un visiteur non plus" Q -c "begin; set local role anon; select * from claim_push_batch(); commit;"
Q -c "update profiles set available=true where id in ('$L','$P')" >/dev/null
RN=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','bricolage','meuble','Monter un lit') returning id" | grep -E '^[0-9a-f-]{36}$')
expect_eq  "brouillon : aucune notification" 0 SR "select count(*) from push_outbox where request_id='$RN'"
pay $RN
expect_eq  "paiement → Lucie et Paul notifiés (pas A, pas Alex)" "$TL,$TP" SR "select string_agg(token, ',' order by token) from claim_push_batch()"
expect_eq  "déjà envoyé : rien de plus" 0 SR "select count(*) from claim_push_batch()"
expect_ok  "Lucie prend la demande" as $L "update requests set status='en_visio', expert_id='$L' where id='$RN'"
expect_eq  "le client est prévenu" "$TA|Lucie vous attend, rejoignez la visio|expert-ready" SR "select token||'|'||body||'|'||(data->>'type') from claim_push_batch()"
Q -c "update profiles set available=false where id='$P'" >/dev/null
RN2=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label,slot_kind,slot_at) values('$A','bricolage','meuble','Poser une étagère','later','2026-12-09 13:00+00') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RN2
expect_eq  "créneau : envoyé même aux indisponibles, heure de Paris" "$TL|« Poser une étagère » · créneau le 09/12 à 14h00. Touchez pour la prendre.,$TP|« Poser une étagère » · créneau le 09/12 à 14h00. Touchez pour la prendre." SR "select string_agg(token||'|'||body, ',' order by token) from claim_push_batch()"
RN4=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','bricolage','meuble','Monter un bureau') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RN4
expect_eq  "visio maintenant : l'intervenant indisponible n'est pas notifié" "$TL" SR "select string_agg(token, ',') from claim_push_batch()"
RN3=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','bricolage','meuble','Monter une table') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RN3
as $L "update requests set status='en_visio', expert_id='$L' where id='$RN3'" >/dev/null
expect_eq  "demande déjà prise avant l'envoi : seul le client est notifié" "$TA" SR "select string_agg(token, ',') from claim_push_batch()"
expect_ok  "rappel après la visio" as $L "update requests set status='terminee' where id='$RN3'; update requests set status='en_visio' where id='$RN3'"
expect_eq  "…le client reçoit « vous rappelle »" "Lucie vous rappelle, rejoignez la visio" SR "select body from claim_push_batch()"
expect_eq  "Paul ne peut pas supprimer le jeton de Lucie" 1 bash -c "$(declare -f Q as); D=$D; as $P \"select unregister_push_token('$TL')\" >/dev/null; Q -c \"select count(*) from push_tokens where token='$TL'\""
expect_eq  "même téléphone, autre compte : le jeton suit le compte connecté" "$P" bash -c "$(declare -f Q as); D=$D; as $P \"select register_push_token('$TL','ios')\" >/dev/null; Q -c \"select user_id from push_tokens where token='$TL'\""
M=$(Q -c "insert into auth.users(email,raw_user_meta_data) values('marc@test.fr','{\"full_name\":\"Marc\"}') returning id" | head -1)
Q -c "insert into pro_applications(user_id,applicant_kind,full_name,trade,categories) values('$M','particulier','Marc','Bricoleur','{bricolage}')" >/dev/null
expect_ok  "l'administrateur valide Marc" as $X "select review_pro_application((select id from pro_applications where user_id='$M'), true)"
expect_eq  "intervenant validé : disponible d'office" t Q -c "select available from profiles where id='$M'"
expect_eq  "déconnexion : jeton supprimé" 0 bash -c "$(declare -f Q as); D=$D; as $P \"select unregister_push_token('$TL')\" >/dev/null; Q -c \"select count(*) from push_tokens where token='$TL'\""

echo "--- Salle d'attente : repli en créneau"
RW=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','bricolage','meuble','Monter une commode') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RW
SR "select count(*) from claim_push_batch()" >/dev/null
expect_err "B ne peut pas déplacer la demande de A" as $B "select reschedule_waiting_request('$RW', now()+interval '1 day')"
expect_err "créneau trop proche refusé" as $A "select reschedule_waiting_request('$RW', now()+interval '5 minutes')"
expect_ok  "A transforme sa demande en créneau" as $A "select reschedule_waiting_request('$RW', now()+interval '1 day')"
expect_eq  "demande en créneau, toujours libre et payée" "later|en_attente|" Q -c "select slot_kind||'|'||status||'|'||coalesce(expert_id::text,'') from requests where id='$RW'"
expect_eq  "Paul, indisponible, est prévenu du créneau" "$TP" SR "select string_agg(token, ',') from claim_push_batch()"
expect_ok  "Lucie prend la demande" as $L "update requests set status='en_visio', expert_id='$L' where id='$RW'"
expect_err "déjà prise : plus de changement de créneau" as $A "select reschedule_waiting_request('$RW', now()+interval '2 days')"
expect_err "A ne peut toujours pas modifier le créneau directement" as $A "update requests set slot_at=now()+interval '3 days' where id='$RW'"

echo "--- Artisan sans attestation (envoyée plus tard)"
N=$(Q -c "insert into auth.users(email,raw_user_meta_data) values('nina@test.fr','{\"full_name\":\"Nina Plombier\"}') returning id" | head -1)
expect_err "renouvellement sans attestation refusé" as $N "insert into pro_applications(user_id,kind,siret) values('$N','renouvellement','93441562100010')"
expect_err "attestation sans date refusée" as $N "insert into pro_applications(user_id,siret,rc_pro_path) values('$N','93441562100010','$N/x.jpg')"
AN=$(as $N "insert into pro_applications(user_id,full_name,siret,company,trade,categories) values('$N','Nina Plombier','93441562100010','Nina Plomberie','Plombière','{plomberie,elec}') returning id" | grep -E '^[0-9a-f-]{36}$')
[ -n "$AN" ] && { pass=$((pass+1)); echo "OK    inscription d'artisan sans attestation"; } || { fail=$((fail+1)); echo "FAIL  inscription sans attestation"; }
expect_ok  "l'administrateur valide Nina" as $X "select review_pro_application('$AN', true)"
expect_eq  "artisan, SIRET enregistré, sans badge" "expert|pro|93441562100010|false" Q -c "select role||'|'||provider_kind||'|'||siret||'|'||(verified_at is not null) from profiles where id='$N'"
RNP=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','plomberie','fuite','Fuite sous évier') returning id" | grep -E '^[0-9a-f-]{36}$')
REL=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Disjoncteur Nina') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RNP $REL
expect_eq  "Nina voit la plomberie, pas l'électricité" "1|0" as $N "select (select count(*) from requests where id='$RNP')||'|'||(select count(*) from requests where id='$REL')"
AN2=$(as $N "insert into pro_applications(user_id,kind,siret,insurer,rc_pro_path,rc_pro_expires_on) values('$N','renouvellement','93441562100010','AXA','$N/rc.jpg',current_date+300) returning id" | grep -E '^[0-9a-f-]{36}$')
expect_ok  "attestation envoyée plus tard, validée" as $X "select review_pro_application('$AN2', true)"
expect_eq  "Nina a le badge et voit l'électricité" "true|1" as $N "select (select is_verified_pro('$N'))||'|'||(select count(*) from requests where id='$REL')"

echo "--- Stripe (script 13) : la base décide, la fonction stripe exécute"
expect_err "un client ne lit pas les actions de paiement" as $A "select * from claim_payment_actions()"
S1=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Stripe débit') returning id" | grep -E '^[0-9a-f-]{36}$')
S2=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Stripe annulation') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $S1 $S2
expect_eq  "empreinte seule : rien à faire" 0 Q -c "select count(*) from claim_payment_actions() where payment_intent in ('pi_test_$S1','pi_test_$S2')"
as $A "update requests set status='annulee' where id='$S2'" >/dev/null
expect_eq  "demande annulée → empreinte libérée" cancel Q -c "select action from claim_payment_actions() where payment_intent='pi_test_$S2'"
as $X "update requests set status='en_visio', expert_id='$X' where id='$S1'" >/dev/null
expect_eq  "visio en cours : pas de débit" 0 Q -c "select count(*) from claim_payment_actions() where payment_intent='pi_test_$S1'"
as $X "update requests set status='terminee' where id='$S1'" >/dev/null
expect_eq  "terminée sans compte rendu ni issue : débit attendu 24 h" 0 Q -c "select count(*) from claim_payment_actions() where payment_intent='pi_test_$S1'"
as $X "insert into reports(request_id,expert_id,diagnosis) values('$S1','$X','Réarmé')" >/dev/null
expect_eq  "compte rendu écrit → débit" capture Q -c "select action from claim_payment_actions() where payment_intent='pi_test_$S1'"
Q -c "update payments set stripe_state='captured', status='debite' where stripe_payment_intent_id='pi_test_$S1'" >/dev/null
expect_eq  "débité : plus rien à faire" 0 Q -c "select count(*) from claim_payment_actions() where payment_intent='pi_test_$S1'"
as $X "update requests set status='remboursee' where id='$S1'" >/dev/null
expect_eq  "remboursée après débit → remboursement Stripe" refund Q -c "select action from claim_payment_actions() where payment_intent='pi_test_$S1'"
S3=$(as $X "insert into requests(client_id,category,symptom_id,symptom_label) values('$X','elec','disj','Admin simulé') returning id" | grep -E '^[0-9a-f-]{36}$')
expect_ok  "l'administrateur peut encore simuler un paiement" as $X "select simulate_payment('$S3')"
as $X "update requests set status='annulee' where id='$S3'" >/dev/null
expect_eq  "paiement simulé ignoré par Stripe" 0 Q -c "select count(*) from claim_payment_actions() where payment_intent='simulated_$S3'"

echo "--- Tarif par intervenant (15 € à 60 €)"
expect_err "tarif sous 15 € refusé" as $X "update profiles set visio_price_cents=1000 where id='$X'"
expect_err "tarif au-dessus de 60 € refusé" as $X "update profiles set visio_price_cents=7000 where id='$X'"
expect_ok  "Alex fixe son tarif à 35 €" as $X "update profiles set visio_price_cents=3500 where id='$X'"
expect_eq  "empreinte électricité = tarif le plus haut du domaine" 3500 Q -c "select max_visio_price_cents('elec')"
expect_err "un client ne calcule pas le prix lui-même" as $A "select max_visio_price_cents('elec')"
P1=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','elec','disj','Tarif figé') returning id" | grep -E '^[0-9a-f-]{36}$')
Q -c "select mark_payment_authorized('$P1','pi_test_$P1',3500)" >/dev/null
as $X "update requests set status='en_visio', expert_id='$X' where id='$P1'" >/dev/null
expect_eq  "tarif figé quand Alex prend la demande" 3500 Q -c "select price_cents from requests where id='$P1'"
as $X "update profiles set visio_price_cents=2000 where id='$X'" >/dev/null
as $X "update requests set price_cents=6000 where id='$P1'" >/dev/null
expect_eq  "tarif figé : ni le changement de profil ni une modification directe ne le changent" 3500 Q -c "select price_cents from requests where id='$P1'"
as $X "update requests set status='terminee' where id='$P1'; insert into reports(request_id,expert_id,diagnosis) values('$P1','$X','ok')" >/dev/null
expect_eq  "débit = tarif figé (jamais plus que l'empreinte)" "capture|3500" Q -c "select action||'|'||amount_to_capture from claim_payment_actions() where payment_intent='pi_test_$P1'"

echo "--- Factures (script 14)"
Q -c "update payments set stripe_state='captured', status='debite', captured_cents=3500 where stripe_payment_intent_id='pi_test_$P1'" >/dev/null
expect_eq  "débit → une facture à fabriquer" 1 Q -c "select count(*) from issue_pending_invoices() where kind='facture' and payment_id=(select id from payments where stripe_payment_intent_id='pi_test_$P1')"
expect_eq  "appel simultané : la facture réservée n'est pas renvoyée (script 15)" 0 Q -c "select count(*) from issue_pending_invoices() where stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "réservation expirée : elle revient (nouvel essai)" 1 Q -c "update invoices set claimed_until=now()-interval '1 second' where stripe_payment_intent_id='pi_test_$P1'; select count(*) from issue_pending_invoices() where stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "numéros continus de la série F (sans trou)" "t" Q -c "select count(*) = max(right(number,5)::int) from invoices where kind='facture'"
expect_eq  "montants TTC / HT / TVA 20 %" "3500|2917|583" Q -c "select amount_ttc_cents||'|'||amount_ht_cents||'|'||vat_cents from invoices where kind='facture' and stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "relancer ne crée pas de seconde facture" 1 Q -c "select count(*) from (select issue_pending_invoices()) x; select count(*) from invoices where kind='facture' and stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "le client lit sa facture" 1 as $A "select count(*) from invoices where stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "un autre client ne la voit pas" 0 as $B "select count(*) from invoices"
expect_err "un client ne peut pas créer de facture" as $A "insert into invoices(number,kind,service_date,client_name,description,amount_ttc_cents,vat_rate,amount_ht_cents,vat_cents) values('X','facture',current_date,'x','x',1,20,1,0)"
expect_eq  "un client ne peut pas modifier sa facture (0 ligne)" 0 as $A "with u as (update invoices set amount_ttc_cents=1 returning 1) select count(*) from u"
expect_err "un client ne fabrique pas de factures" as $A "select issue_pending_invoices()"
I1=$(Q -c "select id from invoices where kind='facture' and stripe_payment_intent_id='pi_test_$P1'")
expect_ok  "envoi enregistré" Q -c "select mark_invoice_sent('$I1','2026/F-1.pdf',true,null)"
expect_eq  "facture envoyée : plus rien à faire" 0 Q -c "select count(*) from issue_pending_invoices() where id='$I1'"
expect_err "un client ne relance pas l'envoi" as $A "select resend_invoice('$I1')"
expect_ok  "l'admin relance l'envoi" as $X "select resend_invoice('$I1')"
expect_eq  "…la facture repart" 1 Q -c "select count(*) from issue_pending_invoices() where id='$I1'"
Q -c "update payments set stripe_state='refunded', status='rembourse' where stripe_payment_intent_id='pi_test_$P1'" >/dev/null
expect_eq  "remboursement après débit → avoir" "AV-$(date +%Y)-00001|3500" Q -c "select number||'|'||amount_ttc_cents from issue_pending_invoices() where kind='avoir' and stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "l'avoir pointe vers la facture" 1 Q -c "select count(*) from invoices a where a.kind='avoir' and a.credit_for='$I1'"
expect_eq  "empreinte libérée sans débit : aucune facture" 0 Q -c "select count(*) from invoices i join payments p on p.id=i.payment_id where p.stripe_state='canceled'"

echo "--- Facturation des intervenants et relevé (script 16)"
M=$(date +%Y-%m-01)
expect_eq  "la facture porte l'intervenant" "$X" Q -c "select expert_id from invoices where id='$I1'"
expect_eq  "l'avoir aussi" "$X" Q -c "select expert_id from invoices where kind='avoir' and credit_for='$I1'"
expect_err "un client n'enregistre pas d'infos de facturation" as $A "select save_billing_info('x','1 rue A','franchise',null,null)"
expect_err "numéro de TVA à la clé fausse refusé" as $X "select save_billing_info('EVENT PARTY','1 rue A, 44000 Nantes','assujetti','FR00934415621','2026-12')"
expect_err "assujetti sans numéro refusé" as $X "select save_billing_info('EVENT PARTY','1 rue A, 44000 Nantes','assujetti',null,'2026-12')"
expect_err "adresse obligatoire" as $X "select save_billing_info('EVENT PARTY','  ','franchise',null,'2026-12')"
expect_ok  "l'intervenant enregistre ses infos et accepte le mandat" as $X "select save_billing_info('EVENT PARTY','1 rue A, 44000 Nantes','assujetti','fr 31 934415621','2026-12')"
expect_eq  "numéro normalisé, mandat horodaté par le serveur" "FR31934415621|2026-12|true" Q -c "select vat_number||'|'||mandate_version||'|'||(mandate_accepted_at is not null) from provider_billing where expert_id='$X'"
T0=$(Q -c "select mandate_accepted_at from provider_billing where expert_id='$X'")
as $X "select save_billing_info('EVENT PARTY','2 rue B, 44000 Nantes','assujetti','FR31934415621',null)" >/dev/null
expect_eq  "modifier l'adresse garde l'acceptation du mandat" "$T0|2 rue B, 44000 Nantes" Q -c "select mandate_accepted_at||'|'||address from provider_billing where expert_id='$X'"
expect_eq  "un client ne lit pas les infos de facturation" 0 as $A "select count(*) from provider_billing"
expect_eq  "l'intervenant lit les siennes" 1 as $X "select count(*) from provider_billing"
expect_eq  "écriture directe sans effet (0 ligne)" 0 as $X "with u as (update provider_billing set vat_status='franchise' returning 1) select count(*) from u"
expect_eq  "relevé : facture + avoir du mois" "2" as $X "select count(*) from my_statement('$M') where number like '%-$(date +%Y)-%' and invoice_id in ('$I1',(select id from invoices where credit_for='$I1'))"
expect_eq  "ligne facture assujetti : TTC|HT|TVA|commission HT|TVA commission|net" "3500|2917|583|420|84|2996" as $X "select amount_ttc_cents||'|'||amount_ht_cents||'|'||vat_cents||'|'||commission_ht_cents||'|'||commission_vat_cents||'|'||net_cents from my_statement('$M') where invoice_id='$I1'"
expect_eq  "l'avoir est négatif" "-3500|-2996" as $X "select amount_ttc_cents||'|'||net_cents from my_statement('$M') where kind='avoir' and invoice_id=(select id from invoices where credit_for='$I1')"
expect_eq  "mois sans activité : relevé vide" 0 as $X "select count(*) from my_statement('2020-01-01')"
expect_err "un client n'a pas de relevé" as $A "select * from my_statement('$M')"
as $X "select save_billing_info(null,'2 rue B, 44000 Nantes','franchise','FR31934415621',null)" >/dev/null
expect_eq  "franchise en base : pas de TVA, numéro effacé" "3500|0|" as $X "select amount_ht_cents||'|'||vat_cents||'|'||coalesce((select vat_number from provider_billing),'') from my_statement('$M') where invoice_id='$I1'"

echo "--- Notifications administrateur (script 18)"
TX='ExponentPushToken[alex-999]'
as $X "select register_push_token('$TX','ios')" >/dev/null
SR "select count(*) from claim_push_batch()" >/dev/null
U=$(Q -c "select id from profiles where role='client' and id not in (select user_id from pro_applications where status='en_attente') and id<>'$X' limit 1")
Q -c "insert into pro_applications(user_id,applicant_kind,kind,full_name,trade,categories) values('$U','particulier','inscription','Test','Bricoleur','{plomberie,bricolage}')" >/dev/null
expect_eq  "nouvelle candidature : seul l'admin est notifié, sans nom" "$TX|Nouvelle candidature|Un particulier veut rejoindre Dépanlive · Plomberie, Bricolage / montage. Touchez pour la vérifier.|admin-application" SR "select string_agg(token||'|'||title||'|'||body||'|'||(data->>'type'), ',') from claim_push_batch()"
RI=$(Q -c "select id from requests where status='terminee' and id not in (select request_id from request_issues where status='ouvert') limit 1")
Q -c "insert into request_issues(request_id,client_id,reason,message) select id,client_id,'visio_coupee','La visio a coupé au milieu' from requests where id='$RI'" >/dev/null
expect_eq  "nouveau signalement : l'admin est notifié (motif lisible)" "$TX|Motif : visio coupée. Touchez pour le traiter.|admin-issue" SR "select string_agg(token||'|'||body||'|'||(data->>'type'), ',') from claim_push_batch()"
Q -c "insert into request_issues(request_id,client_id,reason,message) select r.id,r.client_id,'tarif','Trop cher pour ce que c est' from requests r where r.status='terminee' and r.id not in (select request_id from request_issues where status='ouvert') limit 1" >/dev/null
Q -c "update request_issues set status='clos', resolution_note='déjà vu' where status='ouvert' and reason='tarif'" >/dev/null
expect_eq  "signalement déjà traité avant l'envoi : pas de notification" 0 SR "select count(*) from claim_push_batch()"

echo "--- Panel administrateur (script 17)"
F="now()-interval '30 days'"; T="now()+interval '1 day'"
expect_err "un client n'a pas le tableau de bord" as $A "select admin_dashboard($F,$T)"
expect_err "un intervenant non admin non plus" as $B "select admin_todo()"
expect_eq  "tableau de bord : factures de la période" t as $X "select (admin_dashboard($F,$T)->>'invoices')::int >= 1"
expect_eq  "tableau de bord : courbe par jour (31 ou 32 jours)" t as $X "select jsonb_array_length(admin_dashboard($F,$T)->'daily') between 31 and 32"
expect_eq  "chiffre d'affaires net (facture - avoir) cohérent" t as $X "select (admin_dashboard($F,$T)->>'revenue_ttc')::int = (select coalesce(sum(case when kind='avoir' then -amount_ttc_cents else amount_ttc_cents end),0) from invoices)"
expect_ok  "à traiter" as $X "select admin_todo()"
expect_eq  "liste des intervenants (Alex)" t as $X "select exists (select 1 from jsonb_array_elements(admin_experts()) e where e->>'name'='Alex')"
expect_eq  "couverture : un élément par domaine" t as $X "select jsonb_array_length(admin_coverage()) = (select count(*) from unnest(enum_range(null::category)))"
expect_eq  "recherche par numéro de facture" t as $X "select jsonb_array_length(admin_search('F-$(date +%Y)-0000')) >= 1"
expect_eq  "recherche trop courte : vide" 0 as $X "select jsonb_array_length(admin_search('a'))"
expect_err "un client ne cherche pas" as $A "select admin_search('Alex')"
expect_eq  "export des factures" t as $X "select count(*) >= 2 from admin_invoices($F,$T)"
expect_err "un client n'exporte pas" as $A "select * from admin_invoices($F,$T)"
RF=$(as $A "insert into requests(client_id,category,symptom_id,symptom_label) values('$A','plomberie','fuite','Admin rembourse') returning id" | grep -E '^[0-9a-f-]{36}$')
pay $RF
expect_err "un client ne rembourse pas via le panel" as $A "select admin_refund_request('$RF','x')"
expect_ok  "l'admin rembourse une demande" as $X "select admin_refund_request('$RF','Test')"
expect_eq  "…demande remboursée" remboursee Q -c "select status from requests where id='$RF'"
expect_eq  "…empreinte libérée par le moteur Stripe" cancel Q -c "select action from claim_payment_actions() where payment_intent='pi_test_$RF'"
expect_err "pas deux fois" as $X "select admin_refund_request('$RF',null)"
expect_ok  "le client supprime son compte" as $A "select delete_my_account()"
expect_eq  "…ses factures sont conservées (10 ans), sans lien vers le compte" "2|0" Q -c "select count(*)||'|'||count(client_id) from invoices where stripe_payment_intent_id='pi_test_$P1'"
expect_eq  "…et restent dans le relevé de l'intervenant" 1 as $X "select count(*) from my_statement('$M') where invoice_id='$I1'"

echo; echo "RÉSULTAT : $pass réussis, $fail échoués"
