# Khandal System --- Project Requirements

## 1. Dulmar Guud

**Khandal System** waa web application lagu maamulo
ganacsiyada/qandallada iibiya alaabta dhismaha. Nidaamku wuxuu
taageerayaa qandallo badan oo ku shaqeeya hal system iyo hal domain
guud: **`khandal.com`**.

Qandal kasta wuxuu leeyahay xog ganacsi oo u gaar ah, users u gaar ah,
iyo modules loo oggolaaday. Super Admin-ku wuxuu maamulaa abuurista
qandallada, users-ka, permissions-ka iyo xaaladda akoonnada; **ma arko
xogta ganacsi ee qandal kasta**, sida iibka, stock-ga, deynta ama
dakhliga.

> Dukumentigani waa shuruudaha mashruuca. Ma aha code ama prompt fulin
> ah.

## 2. Ujeeddooyinka Muhiimka ah

-   In hal system lagu maamulo qandallo badan.
-   In qandal cusub lagu abuuri karo Super Admin Dashboard-ka.
-   In qandal kasta yeesho magac, Admin iyo xog u gaar ah.
-   In dhammaan users-ku ka soo galaan `khandal.com`.
-   In login-ka kadib user-ka si toos ah loogu geeyo dashboard-ka
    qandalka loo xilsaaray.
-   In Super Admin-ku xakameeyo qandallada, users-ka iyo modules-ka la
    oggol yahay.
-   In xogta qandalladu si adag u kala go'do.

## 3. Nooca Nidaamka iyo Technology-ga

-   **Nooca:** Web application.
-   **Frontend:** HTML, CSS, JavaScript.
-   **Backend:** PHP.
-   **Database:** MySQL.
-   **Domain-ka guud:** `khandal.com`.
-   **Interface:** Responsive, si fiican uga shaqeeya desktop, tablet
    iyo mobile.
-   **Luqadda interface-ka:** Soomaali ama English; luqadda kama
    dambaysta ah waa in la xaqiijiyaa.

## 4. Qaab-dhismeedka Qandallada

Nidaamku waa multi-tenant: hal application iyo hal database ayaa qaadi
kara qandallo badan, laakiin xogta ganacsiga waa la kala soocayaa iyadoo
qandal kasta lagu xiriirinayo aqoonsi gaar ah (`qandal_id`).

### Tusaale

-   Qandal: Somturkey --- Active
-   Qandal: Darankhandal --- Suspended
-   Qandal: Zahrakhandal --- Active

Magaca qandalka ayaa ka muuqanaya dashboard-ka qandalkaas. Domain-ka
guud weli waa `khandal.com`; looma baahna domain gaar ah qandal kasta.

### Kala-soocidda xogta

Qandal kasta wuxuu leeyahay xog u gaar ah, oo ay ku jiraan:

-   Alaabta iyo stock-ga.
-   Iibka iyo invoices-ka.
-   Macaamiisha.
-   Deymaha.
-   Kharashaadka iyo dhaqaalaha.
-   Shaqaalaha iyo users-ka.
-   Reports-ka iyo settings-ka.

**Stock wadaag ah ma jiro.** Alaab isku magac ah oo ku jirta laba qandal
waxay yeelanaysaa tirro stock oo kala gaar ah. Alaab wareejin qandallada
dhexdooda ah laguma darin shuruudaha hadda la xaqiijiyey.

## 5. User Roles

### 5.1 Super Admin

Super Admin-ku wuxuu maamulaa dhinaca maamulka guud ee platform-ka.

Wuxuu awood u leeyahay:

-   Inuu abuuro qandal cusub.
-   Inuu wax ka beddelo magaca iyo xogta aasaasiga ah ee qandalka.
-   Inuu hawlgeliyo ama xannibo qandal.
-   Inuu abuuro, wax ka beddelo ama xannibo user.
-   Inuu user ku xiro qandal.
-   Inuu doorto modules-ka qandal kasta loo oggol yahay.
-   Inuu dejiyo permissions-ka users-ka.
-   Inuu arko liiska qandallada, magacyadooda, xaaladdooda iyo maamulka
    users-ka.

Super Admin-ku **ma laha dashboard-ka ganacsi ee qandallada** mana arko:

-   Iibka ama dakhliga qandal kasta.
-   Stock-ga iyo alaabta.
-   Deymaha macaamiisha.
-   Kharashaadka, faa'iidada ama khasaaraha.
-   Warbixinnada ganacsi ee qandallada.

### 5.2 Qandal Admin / Owner

Admin-ka qandalka wuxuu maamulaa qandalka loo xilsaaray, wuxuuna arkaa
xogta ganacsiga ee qandalkaas oo keliya.

Awoodaha la qorsheeyey:

-   Maamulka alaabta iyo stock-ga.
-   Maamulka iibka iyo invoices-ka.
-   Maamulka macaamiisha iyo suppliers-ka.
-   Maamulka deynta iyo lacagaha.
-   Maamulka kharashaadka iyo reports-ka.
-   Maamulka shaqaalaha iyo permissions-kooda, iyadoo la raacayo
    awoodaha loo oggolaaday.

### 5.3 Staff

Shaqaalaha waxaa loo oggolaanayaa hawlo gaar ah iyadoo lagu salaynayo
permissions-kooda, tusaale ahaan:

-   Iibinta alaabta.
-   Diiwaangelinta lacag-bixinta.
-   Maamulka stock-ga.
-   Daawashada xog gaar ah ama reports loo oggolaaday.

Staff-ku ma heli karo hawl aan loo oggolaan.

## 6. Super Admin Dashboard

Dashboard-ku waa inuu ahaadaa mid fudud oo kooban. Looma baahna charts,
sales metrics ama financial cards.

### Menu-ga

-   **Qandallada**
-   **Users**

Modules & Permissions waxaa laga geli karaa bogga qandalka ama qaybta
maamulka, iyadoo aan dashboard-ka lagu badin menu-yo.

### Bogga Qandallada

Boggu wuxuu muujinayaa:

-   Cinwaan: `Qandallada`
-   Button: `+ Qandal Cusub`
-   Jadwal leh:
    -   Lambarka
    -   Magaca qandalka
    -   Xaaladda
    -   Hawlgalka

Hawlgal kasta wuxuu yeelan karaa:

-   **Edit** --- wax ka beddel xogta qandalka.
-   **Suspend** --- xannib qandal.
-   **Activate** --- dib u hawlgeli qandal.

Xaaladaha qandalka:

-   `Active`
-   `Suspended`

Super Admin-ku wuxuu arkaa oo keliya xogta maamulka ee loo baahan yahay;
xogta ganacsiga kuma jirto boggan.

### Bogga Users

Wuxuu muujinayaa:

-   Magaca user-ka.
-   Username ama email.
-   Qandalka uu ka tirsan yahay.
-   Role-ka.
-   Xaaladda user-ka.
-   Hawlgallada Edit, Suspend iyo Activate.

Super Admin-ku wuxuu abuuri karaa user cusub, wuxuuna ku xiri karaa
qandal iyo role ku habboon.

## 7. Abuurista Qandal Cusub

Marka la doorto `+ Qandal Cusub`, foomku wuxuu qaadan karaa:

-   Magaca qandalka.
-   Magaca Admin-ka koowaad.
-   Username ama email-ka Admin-ka.
-   Telefoonka, haddii loo baahdo.
-   Habka bilowga ah ee akoonka (tusaale password ku-meel-gaar ah ama
    hab ammaan ah oo password loo dejiyo).
-   Modules-ka qandalka loo oggol yahay.
-   Xaaladda bilowga: Active ama Suspended.

Marka la kaydiyo:

1.  Nidaamku wuxuu abuuraa qandal leh ID gaar ah.
2.  Wuxuu abuuraa ama ku xiraa Admin-ka koowaad.
3.  Wuxuu kaydiyaa modules-ka la oggolaaday.
4.  Qandalka cusub wuxuu ka muuqdaa liiska Super Admin-ka.
5.  Admin-ka cusub marka uu galo `khandal.com`, waxaa loo diraa
    dashboard-ka qandalka loo xilsaaray.

## 8. Modules & Permissions

Super Admin-ku waa inuu awood u yeesho inuu qandal kasta u shido ama uga
damiyo modules gaar ah.

Modules-ka la qorsheeyey:

-   Products & Inventory
-   Sales & Invoices
-   Customers
-   Suppliers
-   Debts / Credit
-   Payments
-   Expenses
-   Reports
-   Settings
-   User Management

Module kasta wuxuu yeelan karaa xaalad `Enabled` ama `Disabled`.

Waxaa muhiim ah in module la damiyo aanu kaliya ka qarsoomin menu-ga;
backend-ku sidoo kale waa inuu diido codsiyada module-kaas.

### User Permissions

Permissions-ka shaqaalaha waxaa lagu dejin karaa hawlaha ay qaban
karaan, sida:

-   View
-   Create
-   Edit
-   Delete
-   Receive Payment
-   View Reports

Permissions-ka saxda ah iyo modules-ka kama dambaysta ah waa in la
xaqiijiyaa ka hor horumarinta.

## 9. Suspend iyo Activate

### Qandal la xannibay

-   Users-ka qandalkaas looma oggola gelitaanka dashboard-ka ganacsiga.
-   Xogta qandalka lama tirtirayo.
-   Super Admin-ku wuxuu dib u hawlgelin karaa qandalka.

### User la xannibay

-   User-kaas keliya ayaa laga joojinayaa gelitaanka.
-   Qandalka iyo users-ka kale way sii shaqaynayaan.

Xannibaadda waa in lagu dhaqan geliyo backend-ka, ma aha in button ama
menu oo keliya la beddelo.

## 10. Login iyo Routing

Dhammaan users-ku waxay ka soo galayaan:

`https://khandal.com`

Kadib login:

-   Super Admin → Super Admin Dashboard.
-   Qandal Admin → Dashboard-ka qandalka loo xilsaaray.
-   Staff → Dashboard-ka iyo modules-ka loo oggolaaday.

Backend-ku waa inuu aqoonsadaa user-ka, role-kiisa, xaaladdiisa,
qandalka uu ka tirsan yahay iyo permissions-kiisa. User-ku ma dooran
karo ama iskama beddeli karo `qandal_id` si uu u arko xog aan loo
oggolayn.

Haddii mustaqbalka hal user loo oggolaado qandallo badan, waxaa lagu
dari karaa qandal-switcher; tani weli waa go'aan u baahan xaqiijin.

## 11. Modules-ka Ganacsiga Qandal Kasta

Qaybahan waxaa loogu talagalay dashboard-ka qandalka, mana aha Super
Admin Dashboard-ka.

### Products & Inventory

-   Diiwaangelinta alaabta.
-   Qaybaha alaabta.
-   Qiimaha iibka iyo qiimaha soo-iibsiga.
-   Tirada stock-ga.
-   Digniin stock hoose.
-   Taariikhda isbeddelka stock-ga.

### Sales & Invoices

-   Diiwaangelinta iibka.
-   Xisaabinta wadarta.
-   Invoice iyo rasiid.
-   Diiwaangelinta lacag-bixinta.
-   Cusboonaysiinta stock-ga marka iibku dhaco.

### Customers & Suppliers

-   Diiwaangelinta macaamiisha.
-   Diiwaangelinta alaab-qeybiyeyaasha.
-   Xogta xiriirka.
-   Taariikhda macaamilka.

### Debts, Payments & Expenses

Qaybahan waxaa lagu dhisi karaa marka la xaqiijiyo hababka lacag-bixinta
iyo xeerarka deynta.

### Reports

Reports-ka ganacsiga waxaa arki kara users-ka qandalka ee loo oggolaaday
oo keliya.

## 12. Security Requirements

-   Password-yada waa in lagu kaydiyaa hash ammaan ah, aan plain text
    ahayn.
-   Dhammaan pages-ka iyo actions-ka waa in backend-ku xaqiijiyaa
    permissions-ka.
-   Query kasta oo xog ganacsi keenaya waa inuu ku xaddidnaadaa qandalka
    user-ka.
-   Waa in laga hortagaa in user-ku beddelo ID-ga URL ama request si uu
    u helo xog qandal kale.
-   Isticmaal prepared statements si looga hortago SQL injection.
-   Samee session security iyo logout sax ah.
-   Hawlgallada maamulka muhiimka ah waa in lagu diiwaangeliyo audit
    log.
-   Xannibaadda qandal ama user waa in isla markiiba saamayso
    gelitaanka.
-   Ha tusin Super Admin-ka xogta iibka, stock-ga, deynta ama dhaqaalaha
    qandallada.

## 13. Database Design --- Heerka Shuruudaha

Database-ku wuxuu u baahan doonaa ugu yaraan tables u dhigma:

-   `qandals`
-   `users`
-   `roles`
-   `permissions`
-   `role_permissions`
-   `qandal_modules`
-   `user_permissions` ama qaab kale oo permissions-ka users-ka loo
    kaydiyo
-   `products`
-   `product_categories`
-   `stock_movements`
-   `customers`
-   `suppliers`
-   `sales`
-   `sale_items`
-   `payments`
-   `expenses`
-   `audit_logs`

Tables-ka ganacsiga sida `products`, `sales`, `customers`, `payments`
iyo `expenses` waa inay leeyihiin `qandal_id` si xogta loo kala sooco.
Xiriirrada iyo schema-ga kama dambaysta ah waa in la naqshadeeyaa ka hor
coding-ka.

## 14. UI / Design Requirements

-   Naqshad fudud, nadiif ah oo professional ah.
-   Midabada ugu waaweyn: blue iyo white.
-   Cards iyo shadows khafiif ah.
-   Status badges kala cad: Active iyo Suspended.
-   Dashboard-ka Super Admin-ka ha lahaado waxyaabo kooban.
-   Ha ku darin charts ama xog maaliyadeed Super Admin Dashboard-ka.
-   Responsive ha noqdo desktop, tablet iyo mobile.
-   Magaca `Khandal` ha ahaado magaca guud ee system-ka.
-   Dashboard-ka qandal kasta ha muujiyo magaca qandalkaas, halkii uu ka
    muujin lahaa magaca qandal kale.

## 15. Waxyaabaha Aan Weli La Go'aamin

Qodobadan waa in la xaqiijiyaa ka hor inta aan la dhisin:

1.  Hababka lacag-bixinta: cash, mobile money ama labadaba.
2.  In iib deyn ah la oggol yahay iyo in suppliers-ka lacag lagu
    leeyahay la maamulo.
3.  In Admin-ku abuuri karo users cusub iyo xadka permissions-kiisa.
4.  In hal user loo oggolaan karo qandallo badan.
5.  Liiska kama dambaysta ah ee modules-ka iyo permissions-kooda.
6.  In la baahan yahay audit logs faahfaahsan iyo backup settings.
7.  Luqadda interface-ka: Soomaali, English ama labadaba.

## 16. Qeexidda Guusha (Acceptance Criteria)

Mashruuca waxaa loo tixgelin karaa inuu buuxiyey shuruudaha aasaasiga ah
marka:

-   Super Admin-ku abuuri karo qandal cusub.
-   Qandalka cusub yeesho Admin account.
-   Super Admin-ku qandal kasta u shidi karo ama uga damin karo modules.
-   Super Admin-ku xannibi karo ama dib u hawlgelin karo qandal iyo
    user.
-   Users-ku ka soo geli karaan `khandal.com`.
-   Login-ka kadib users-ku tagaan dashboard-ka ku habboon role-kooda
    iyo qandalka loo xilsaaray.
-   Qandal kastaa arko xogtiisa oo keliya.
-   Stock-ga qandalladu kala go'an yahay.
-   Super Admin-ku aanu arki karin xogta ganacsi ee qandallada.
-   Permissions-ku backend-ka ka shaqeeyaan, oo aan lagu koobnayn qarin
    menu.

------------------------------------------------------------------------

**Xaaladda dukumentiga:** Requirements draft --- sugaya xaqiijinta
qodobada ku taxan qaybta 15 ka hor inta aan la bilaabin
implementation-ka.
