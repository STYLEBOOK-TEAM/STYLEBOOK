package com.stylebook.config;

import com.stylebook.entity.*;
import com.stylebook.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Seeds the demo shops: ten Ghanaian barbershops, salons, a nail bar and a spa, plus one new
 * shop waiting for admin approval. All demo accounts end in @demoshops.com and use
 * the DEMO_PASSWORD setting. The local start scripts set it to a simple one; when it is missing,
 * nobody can sign in to them. Photos are real photos from Wikimedia Commons (see docs/PHOTO-CREDITS.md),
 * served from the backend's own /uploads folder.
 *
 * <p>Runs at startup in demo mode. It reseeds when SEED_VERSION changes, and refreshes the demo
 * data every REFRESH_DAYS days so booking history and stats always cover the last month.
 * Only @demoshops.com accounts and their shops are ever removed; accounts people sign up
 * with are never touched.
 */
@Component
@ConditionalOnProperty(name = "stylebook.demo-mode", havingValue = "true")
@Order(2)
@RequiredArgsConstructor
public class DemoDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final ShopRepository shopRepository;
    private final ServiceRepository serviceRepository;
    private final ShopPhotoRepository shopPhotoRepository;
    private final PostRepository postRepository;
    private final BookingRepository bookingRepository;
    private final ReviewRepository reviewRepository;
    private final PromoRepository promoRepository;
    private final org.springframework.transaction.PlatformTransactionManager txManager;
    private final CommentRepository commentRepository;
    private final LikeRepository likeRepository;
    private final FavouriteRepository favouriteRepository;
    private final PasswordEncoder passwordEncoder;
    private final StaffRepository staffRepository;

    /** Extra customers who only appear in shop history and stats (nobody signs in as them). */
    private final java.util.List<User> regulars = new java.util.ArrayList<>();

    private static final String[] STYLIST_POOL = {
        "Nana", "Akua", "Kwesi", "Esi", "Yaw", "Abena", "Kojo", "Ama", "Fiifi", "Adwoa",
        "Kwabena", "Efua", "Selorm", "Dede", "Mawuli", "Afia", "Kofi", "Naa", "Edem", "Araba"
    };
    private int stylistIndex = 0;

    @Value("${stylebook.app.base-url}")
    private String baseUrl;

    @Value("${stylebook.demo-password:}")
    private String demoPassword;

    /** One hash shared by every demo account; set at the start of {@link #run}. */
    private String demoPasswordHash;

    private static final String HOURS_STANDARD =
        "{\"MON\":\"09:00-19:00\",\"TUE\":\"09:00-19:00\",\"WED\":\"09:00-19:00\",\"THU\":\"09:00-19:00\",\"FRI\":\"09:00-19:00\",\"SAT\":\"08:00-20:00\"}";
    private static final String HOURS_BARBER =
        "{\"MON\":\"08:00-20:00\",\"TUE\":\"08:00-20:00\",\"WED\":\"08:00-20:00\",\"THU\":\"08:00-20:00\",\"FRI\":\"08:00-21:00\",\"SAT\":\"07:00-21:00\",\"SUN\":\"10:00-18:00\"}";
    private static final String HOURS_SPA =
        "{\"TUE\":\"10:00-18:00\",\"WED\":\"10:00-18:00\",\"THU\":\"10:00-18:00\",\"FRI\":\"10:00-19:00\",\"SAT\":\"09:00-19:00\",\"SUN\":\"11:00-17:00\"}";

    private String img(String name) {
        return baseUrl + "/uploads/" + name + ".jpg";
    }

    /** Bump this whenever demo data changes: old demo data is wiped and reseeded automatically. */
    private static final String SEED_VERSION = "0300000001";

    /** Demo data older than this is rebuilt at the next start, so dates stay recent. */
    private static final int REFRESH_DAYS = 14;

    /** The marker account; its unused verification-token field records the seed version and date. */
    private static final String MARKER_EMAIL = "kofi@demoshops.com";
    private static final String MARKER_PREFIX = "demo-seed:";

    @Override
    public void run(String... args) {
        if (demoPassword == null || demoPassword.isBlank()) {
            // No password chosen: lock the demo accounts with a random one rather than fall
            // back to something written in a public repository.
            System.out.println("[DemoData] DEMO_PASSWORD is not set, so demo accounts can't sign in.");
            demoPasswordHash = passwordEncoder.encode(java.util.UUID.randomUUID().toString());
        } else {
            demoPasswordHash = passwordEncoder.encode(demoPassword.trim());
        }

        User marker = userRepository.findByEmail(MARKER_EMAIL).orElse(null);
        if (marker != null && isCurrent(marker.getEmailVerificationToken())) {
            System.out.println("[DemoData] Demo shops up to date (version " + SEED_VERSION + ") - skipping.");
            applyDemoPassword();
            addMissingLogos();
            return;
        }
        org.springframework.transaction.support.TransactionTemplate tx =
                new org.springframework.transaction.support.TransactionTemplate(txManager);
        if (marker != null || userRepository.findByEmail("ama@demoshops.com").isPresent()) {
            System.out.println("[DemoData] Old or outdated demo data found - wiping and reseeding...");
            tx.execute(status -> { wipeDemoData(); return null; });
        }
        tx.execute(status -> { seedAll(); return null; });
    }

    /** Updates accounts seeded earlier, so changing DEMO_PASSWORD works without a reseed. */
    private void applyDemoPassword() {
        java.util.List<User> demoUsers = userRepository.findAll().stream()
            .filter(u -> u.getEmail() != null && u.getEmail().endsWith("@demoshops.com"))
            .toList();
        demoUsers.forEach(u -> u.setPassword(demoPasswordHash));
        userRepository.saveAll(demoUsers);
    }

    /**
     * Demo shops seeded before logos existed get theirs here, without reseeding (which would
     * clear bookings). A logo an owner uploaded themselves is never replaced.
     */
    private void addMissingLogos() {
        org.springframework.transaction.support.TransactionTemplate tx =
                new org.springframework.transaction.support.TransactionTemplate(txManager);
        tx.execute(status -> {
            int added = 0;
            for (String key : DEMO_LOGO_KEYS) {
                User owner = userRepository.findByEmail(key + "@demoshops.com").orElse(null);
                if (owner == null) continue;
                Shop shop = shopRepository.findByOwnerAndIsActiveTrue(owner).orElse(null);
                if (shop == null || shop.getLogoUrl() != null) continue;
                shop.setLogoUrl(img("logo-" + key));
                shopRepository.save(shop);
                added++;
            }
            if (added > 0) System.out.println("[DemoData] Added logos to " + added + " demo shops.");
            return null;
        });
    }

    private static final String[] DEMO_LOGO_KEYS = {
        "kofi", "yaw", "selorm", "fuseini", "akosua", "adjoa", "esi", "dede", "efua", "abena", "amina"
    };

    /** True when the marker says this seed version was created less than REFRESH_DAYS ago. */
    private static boolean isCurrent(String token) {
        if (token == null || !token.startsWith(MARKER_PREFIX)) return false;
        String[] parts = token.substring(MARKER_PREFIX.length()).split(":");
        if (parts.length != 2 || !SEED_VERSION.equals(parts[0])) return false;
        try {
            LocalDate seeded = LocalDate.parse(parts[1]);
            return !seeded.plusDays(REFRESH_DAYS).isBefore(LocalDate.now());
        } catch (java.time.format.DateTimeParseException e) {
            return false;
        }
    }

    private void seedAll() {
        System.out.println("[DemoData] Seeding demo shops...");

        User ama = customer("Ama Mensah", "ama@demoshops.com", "0244000001");
        User kwame = customer("Kwame Boateng", "kwame@demoshops.com", "0244000002");
        regulars.clear();
        regulars.add(customer("Yaa Asantewaa", "yaa@demoshops.com", "0244000003"));
        regulars.add(customer("Kojo Mensah", "kojo.m@demoshops.com", "0244000004"));
        regulars.add(customer("Efia Owusu", "efia@demoshops.com", "0244000005"));
        regulars.add(customer("Kwaku Darko", "kwaku@demoshops.com", "0244000006"));
        regulars.add(customer("Adjoa Sarpong", "adjoa.s@demoshops.com", "0244000007"));
        regulars.add(ama);
        regulars.add(kwame);

        Shop kofiShop = seedShop("Kofi", "kofi@demoshops.com", "0244100001",
            "Kofi's Barbering Salon", Shop.ShopCategory.BARBERSHOP,
            "Accra", 5.6837, -0.1660, "Madina, near Zongo Junction", HOURS_BARBER,
            "Neighbourhood barbering salon in Madina. Clean fades, sharp line-ups and beard work, "
                + "with the football on the TV. Walk-ins welcome, but booking skips the queue.",
            new String[][]{{"Low cut", "30", "30"}, {"Skin fade", "50", "40"},
                {"Beard shape-up", "25", "20"}, {"Hair dye (black)", "60", "45"}, {"Kids' cut", "20", "20"}},
            "kofi-1", new String[]{"kofi-2", "kofi-3", "kofi-4"},
            "kofi-5", "Saturday is our busiest day. Book your slot from Friday so you don't wait.",
            ama, kwame, 5, 4, "Best fade in Madina. In and out in 40 minutes.",
            "Clean shop and the booking time was respected.");

        Shop yawShop = seedShop("Yaw", "yaw@demoshops.com", "0244100002",
            "Fresh Lines Barber Studio", Shop.ShopCategory.BARBERSHOP,
            "Kumasi", 6.6750, -1.5640, "Ayeduase, near KNUST main gate", HOURS_BARBER,
            "Student-friendly barber studio a short walk from KNUST. Fades, tapers and waves, "
                + "and late opening on Fridays.",
            new String[][]{{"Taper fade", "35", "30"}, {"Waves cut and brush", "45", "40"},
                {"Line-up only", "15", "15"}, {"Full grooming", "80", "60"}},
            "yaw-1", new String[]{"yaw-2", "yaw-3"},
            "yaw-2", "Exams this week? Come fresh. Morning slots are free on most days.",
            kwame, ama, 5, 5, "Always on time, even during exams.", "My go-to before every presentation.");

        seedShop("Selorm", "selorm@demoshops.com", "0244100003",
            "Volta Cutz", Shop.ShopCategory.BARBERSHOP,
            "Ho", 6.6008, 0.4713, "Ho Bankoe, opposite the lorry station", HOURS_BARBER,
            "Barbering in the heart of Ho. Quick cuts for work and school, plus kids' cuts on Saturday mornings.",
            new String[][]{{"Low cut", "25", "25"}, {"Fade", "40", "35"},
                {"Kids' cut", "15", "20"}, {"Beard trim", "15", "15"}},
            "selorm-1", new String[]{"selorm-2"},
            "selorm-2", "Our clippers are serviced every week. Sharp blades, clean cuts.",
            ama, kwame, 4, 5, "Good cut at a fair price.", "Selorm takes his time with the line-up.");

        seedShop("Fuseini", "fuseini@demoshops.com", "0244100004",
            "Northern Kings Barbershop", Shop.ShopCategory.BARBERSHOP,
            "Tamale", 9.4008, -0.8393, "Aboabo, Market road", HOURS_BARBER,
            "Family barbershop in Aboabo. Men's cuts, clean shaves and children's cuts.",
            new String[][]{{"King's cut", "30", "30"}, {"Clean shave", "20", "20"},
                {"Children's cut", "15", "20"}, {"Cut and shave", "45", "45"}},
            "fuseini-1", new String[]{"fuseini-2"},
            "fuseini-1", "Friday rush? Book ahead and skip the wait.",
            kwame, ama, 4, 4, "Tamale's finest, no argument.", "Patient with my little boy.");

        seedShop("Akosua", "akosua@demoshops.com", "0244100005",
            "Auntie Akos Hair & Beauty", Shop.ShopCategory.SALON,
            "Kumasi", 6.6950, -1.6200, "Adum, behind Kejetia market", HOURS_STANDARD,
            "Busy ladies' salon in Adum. Weaving, relaxer, wash and set under the hood dryers, and wig fitting.",
            new String[][]{{"Ghana weaving", "120", "120"}, {"Relaxer and style", "100", "90"},
                {"Wash and set", "60", "60"}, {"Wig fitting", "80", "45"}},
            "akosua-1", new String[]{"akosua-2", "akosua-3"},
            "akosua-2", "December bookings are open. Come early, we close the door at 7.",
            ama, kwame, 5, 4, "My weaving lasted the whole month.", "Busy but well organised.");

        Shop adjoaShop = seedShop("Adjoa", "adjoa@demoshops.com", "0244100006",
            "Adjoa's Braids & Natural Hair", Shop.ShopCategory.SALON,
            "Accra", 5.5470, -0.2640, "Dansoman, Last Stop", HOURS_STANDARD,
            "Braids, cornrows and twists for natural hair. Bring your own extensions or buy them here.",
            new String[][]{{"Knotless braids", "350", "240"}, {"Cornrows", "80", "60"},
                {"Twists", "200", "180"}, {"Natural hair treatment", "90", "60"}},
            "adjoa-1", new String[]{"adjoa-2", "adjoa-3", "adjoa-4"},
            "adjoa-2", "Twists for the holidays. Long styles take time, so book the morning slot.",
            ama, kwame, 5, 5, "My braids lasted six weeks.", "Neat parts and no pulling.");

        seedShop("Esi", "esi@demoshops.com", "0244100007",
            "Maame Esi Hair Corner", Shop.ShopCategory.SALON,
            "Cape Coast", 5.1150, -1.2700, "Abura, near the junction", HOURS_STANDARD,
            "Small roadside salon for everyday styles: cornrows, threading and wash and blow-dry.",
            new String[][]{{"Cornrows", "50", "60"}, {"African threading", "30", "45"},
                {"Wash and blow-dry", "40", "40"}, {"Kids' braids", "40", "60"}},
            "esi-1", new String[]{"esi-2"},
            "esi-2", "Open from 9. Kids' braids on Saturday mornings.",
            kwame, ama, 4, 4, "Quick and cheap, and Esi is very friendly.", "Did my daughter's hair for school.");

        Shop dedeShop = seedShop("Dede", "dede@demoshops.com", "0244100008",
            "Glow by Dede Makeup Studio", Shop.ShopCategory.SALON,
            "Accra", 5.6350, -0.1250, "Spintex Road, near the Coca-Cola roundabout", HOURS_STANDARD,
            "Makeup for weddings, engagements, photoshoots and nights out. Studio or home service.",
            new String[][]{{"Bridal makeup", "600", "120"}, {"Party glam", "250", "60"},
                {"Soft glam", "180", "45"}, {"Gele tying", "80", "20"}},
            "dede-1", new String[]{"dede-2", "dede-3", "dede-4"},
            "dede-4", "Wedding season is here. Bridal trials on weekday mornings.",
            ama, kwame, 5, 5, "My makeup lasted from church to the reception.", "Dede listens to what you want.");

        seedShop("Efua", "efua@demoshops.com", "0244100009",
            "Harbour City Nails", Shop.ShopCategory.NAILS,
            "Tema", 5.6698, -0.0166, "Community 1, near the roundabout", HOURS_STANDARD,
            "Gel, acrylics and pedicures in Tema. Over a hundred colours to choose from.",
            new String[][]{{"Gel manicure", "120", "60"}, {"Acrylic full set", "200", "90"},
                {"Pedicure", "100", "60"}, {"Nail art (per set)", "40", "30"}},
            "efua-1", new String[]{"efua-2", "efua-3"},
            "efua-2", "New colours just in. Pedicure Tuesdays are 20% off.",
            kwame, ama, 4, 5, "My acrylics always last a month.", "Gentle hands and lots of colours.");

        Shop abenaShop = seedShop("Abena", "abena@demoshops.com", "0244100010",
            "Shea Glow Spa", Shop.ShopCategory.SPA,
            "Takoradi", 4.8990, -1.7600, "Beach Road, near Market Circle", HOURS_SPA,
            "Quiet spa using shea butter and black soap. Massages, facials and foot care.",
            new String[][]{{"Shea butter massage", "250", "90"}, {"Black soap facial", "150", "60"},
                {"Foot massage", "100", "45"}, {"Couples massage", "450", "90"}},
            "abena-1", new String[]{"abena-2", "abena-3", "abena-4", "abena-5"},
            "abena-5", "Our shea butter comes from Tamale. Ask about it at your next massage.",
            ama, kwame, 5, 4, "Left feeling like a new person.", "Very calm, and the room was spotless.");

        // Loyalty offers: every Nth visit gets a discount.
        loyalty(kofiShop, 5, 20);
        loyalty(adjoaShop, 4, 15);
        loyalty(yawShop, 6, 25);

        // The app admin (approves new shops) and one shop waiting for approval.
        userRepository.save(User.builder()
            .fullName("StyleBook Admin").email("admin@demoshops.com").phone("0244000000")
            .password(demoPasswordHash)
            .role(User.UserRole.CUSTOMER)
            .emailVerified(true)
            .admin(true)
            .build());
        seedPendingShop();

        // Paid plans + promo offers (promos are a Pro/Enterprise feature)
        upgrade(adjoaShop, Shop.SubscriptionPlan.PRO);
        upgrade(yawShop, Shop.SubscriptionPlan.PRO);
        upgrade(dedeShop, Shop.SubscriptionPlan.ENTERPRISE);
        upgrade(abenaShop, Shop.SubscriptionPlan.PRO);
        promo(adjoaShop, "adjoa-5", "Holiday braids: 20% off knotless braids and twists this month.");
        promo(yawShop, "yaw-3", "Student Wednesdays: show your student ID and pay 25% less for any cut.");
        promo(dedeShop, "dede-3", "Bridal package: trial plus wedding-day makeup for GHS 750 instead of 900.");

        // Record the version and date on the marker, so the next start knows the data is current.
        userRepository.findByEmail(MARKER_EMAIL).ifPresent(m -> {
            m.setEmailVerificationToken(MARKER_PREFIX + SEED_VERSION + ":" + LocalDate.now());
            userRepository.save(m);
        });

        System.out.println("[DemoData] Done - 10 shops with stylists and booking history, 3 promos seeded.");
    }

    private void wipeDemoData() {
        java.util.Set<java.util.UUID> demoUserIds = new java.util.HashSet<>();
        java.util.List<User> demoUsers = new java.util.ArrayList<>();
        for (User u : userRepository.findAll()) {
            if (u.getEmail() != null && u.getEmail().endsWith("@demoshops.com")) {
                demoUsers.add(u);
                demoUserIds.add(u.getId());
            }
        }
        java.util.Set<java.util.UUID> demoShopIds = new java.util.HashSet<>();
        java.util.List<Shop> demoShops = new java.util.ArrayList<>();
        for (Shop sh : shopRepository.findAll()) {
            if (demoUserIds.contains(sh.getOwner().getId())) {
                demoShops.add(sh);
                demoShopIds.add(sh.getId());
            }
        }
        java.util.Set<java.util.UUID> demoPostIds = new java.util.HashSet<>();
        java.util.List<Post> demoPosts = new java.util.ArrayList<>();
        for (Post po : postRepository.findAll()) {
            if (demoShopIds.contains(po.getShop().getId())) {
                demoPosts.add(po);
                demoPostIds.add(po.getId());
            }
        }
        reviewRepository.deleteAll(reviewRepository.findAll().stream()
            .filter(r -> demoShopIds.contains(r.getShop().getId())
                || demoUserIds.contains(r.getCustomer().getId())).toList());
        commentRepository.deleteAll(commentRepository.findAll().stream()
            .filter(c -> demoPostIds.contains(c.getPost().getId())
                || demoUserIds.contains(c.getUser().getId())).toList());
        likeRepository.deleteAll(likeRepository.findAll().stream()
            .filter(l -> demoPostIds.contains(l.getPost().getId())
                || demoUserIds.contains(l.getUser().getId())).toList());
        postRepository.deleteAll(demoPosts);
        bookingRepository.deleteAll(bookingRepository.findAll().stream()
            .filter(b -> demoShopIds.contains(b.getShop().getId())
                || demoUserIds.contains(b.getCustomer().getId())).toList());
        staffRepository.deleteAll(staffRepository.findAll().stream()
            .filter(st -> demoShopIds.contains(st.getShop().getId())).toList());
        favouriteRepository.deleteAll(favouriteRepository.findAll().stream()
            .filter(f -> demoShopIds.contains(f.getShop().getId())
                || demoUserIds.contains(f.getCustomer().getId())).toList());
        promoRepository.deleteAll(promoRepository.findAll().stream()
            .filter(pr -> demoShopIds.contains(pr.getShop().getId())).toList());
        shopPhotoRepository.deleteAll(shopPhotoRepository.findAll().stream()
            .filter(ph -> demoShopIds.contains(ph.getShop().getId())).toList());
        serviceRepository.deleteAll(serviceRepository.findAll().stream()
            .filter(sv -> demoShopIds.contains(sv.getShop().getId())).toList());
        shopRepository.deleteAll(demoShops);
        userRepository.deleteAll(demoUsers);
        System.out.println("[DemoData] Old demo data removed (" + demoShops.size() + " shops).");
    }

    private User customer(String name, String email, String phone) {
        User u = User.builder()
            .fullName(name).email(email).phone(phone)
            .password(demoPasswordHash)
            .role(User.UserRole.CUSTOMER)
            .emailVerified(true)
            .build();
        return userRepository.save(u);
    }

    private Shop seedShop(String ownerFirst, String email, String phone, String shopName,
                          Shop.ShopCategory category, String city, double lat, double lng,
                          String locationDesc, String hours, String description,
                          String[][] services, String coverImg, String[] galleryImgs,
                          String postImg, String postCaption,
                          User cust1, User cust2, int rating1, int rating2,
                          String reviewText1, String reviewText2) {
        User owner = User.builder()
            .fullName(ownerFirst + " (Demo Owner)").email(email).phone(phone)
            .password(demoPasswordHash)
            .role(User.UserRole.OWNER)
            .emailVerified(true)
            .build();
        userRepository.save(owner);

        Shop shop = Shop.builder()
            .owner(owner).name(shopName).category(category).city(city)
            .description(description)
            .latitude(lat).longitude(lng)
            .locationDescription(locationDesc)
            .openingHours(hours)
            .coverImageUrl(img(coverImg))
            .logoUrl(img("logo-" + email.substring(0, email.indexOf('@'))))
            .plan(Shop.SubscriptionPlan.FREE)
            .isActive(true).avgRating(0.0).reviewCount(0)
            .approvalStatus("APPROVED")
            .build();
        shopRepository.save(shop);

        com.stylebook.entity.Service firstService = null;
        for (String[] sv : services) {
            com.stylebook.entity.Service service = com.stylebook.entity.Service.builder()
                .shop(shop).name(sv[0])
                .price(new BigDecimal(sv[1]))
                .durationMinutes(Integer.parseInt(sv[2]))
                .isActive(true)
                .build();
            serviceRepository.save(service);
            if (firstService == null) firstService = service;
        }

        for (String g : galleryImgs) {
            shopPhotoRepository.save(ShopPhoto.builder()
                .shop(shop)
                .imageUrl(img(g))
                .build());
        }

        // Stylists: the owner plus two from the pool, so "pick your stylist" has choices.
        java.util.List<Staff> team = new java.util.ArrayList<>();
        team.add(staffRepository.save(Staff.builder().shop(shop).name(ownerFirst)
            .specialty("Owner").active(true).build()));
        for (int i = 0; i < 2; i++) {
            String name = STYLIST_POOL[stylistIndex++ % STYLIST_POOL.length];
            team.add(staffRepository.save(Staff.builder().shop(shop).name(name)
                .specialty(i == 0 ? "Senior stylist" : "Stylist").active(true).build()));
        }

        seedHistory(shop, services, team);

        postRepository.save(Post.builder().shop(shop)
            .imageUrl(img(postImg))
            .caption(postCaption).likeCount(0).build());

        Booking b1 = bookingRepository.save(Booking.builder()
            .customer(cust1).shop(shop).service(firstService).staff(team.get(0))
            .bookingDate(LocalDate.now().minusDays(6)).bookingTime(LocalTime.of(10, 0))
            .status(Booking.BookingStatus.COMPLETED).rescheduled(false)
            .build());
        Booking b2 = bookingRepository.save(Booking.builder()
            .customer(cust2).shop(shop).service(firstService).staff(team.get(1))
            .bookingDate(LocalDate.now().minusDays(3)).bookingTime(LocalTime.of(14, 0))
            .status(Booking.BookingStatus.COMPLETED).rescheduled(false)
            .build());

        reviewRepository.save(Review.builder()
            .customer(cust1).shop(shop).booking(b1).rating(rating1).comment(reviewText1)
            .imageUrl(img(galleryImgs[0])).build());
        reviewRepository.save(Review.builder()
            .customer(cust2).shop(shop).booking(b2).rating(rating2).comment(reviewText2).build());

        shop.setAvgRating(Math.round(((rating1 + rating2) / 2.0) * 10.0) / 10.0);
        shop.setReviewCount(2);
        shopRepository.save(shop);
        return shop;
    }

    /**
     * About a month of past appointments (mostly paid, a few cancelled) and a few upcoming
     * ones, so the owner's Business Insights charts have something to show. Uses a fixed
     * random seed per shop, so every restart produces the same history.
     */
    private void seedHistory(Shop shop, String[][] services, java.util.List<Staff> team) {
        java.util.List<com.stylebook.entity.Service> menu = serviceRepository.findAll().stream()
            .filter(sv -> sv.getShop().getId().equals(shop.getId())).toList();
        if (menu.isEmpty() || regulars.isEmpty()) return;

        java.util.Random random = new java.util.Random(shop.getName().hashCode());
        int[] busyHours = {9, 10, 10, 11, 12, 13, 14, 15, 15, 16, 16, 17};
        Booking.PaymentMethod[] methods = {
            Booking.PaymentMethod.MOBILE_MONEY, Booking.PaymentMethod.MOBILE_MONEY,
            Booking.PaymentMethod.CASH, Booking.PaymentMethod.CASH, Booking.PaymentMethod.CARD
        };

        int count = 18 + random.nextInt(10);
        for (int i = 0; i < count; i++) {
            LocalDate day = LocalDate.now().minusDays(1 + random.nextInt(28));
            // Weekends are busier, as in real salons.
            if (day.getDayOfWeek().getValue() < 5 && random.nextInt(3) == 0) {
                day = day.plusDays(5 - day.getDayOfWeek().getValue());
                if (!day.isBefore(LocalDate.now())) day = day.minusDays(7);
            }
            // Favour the first services on the menu, so "top services" has a clear winner.
            com.stylebook.entity.Service service = menu.get(
                Math.min(menu.size() - 1, (int) Math.floor(Math.pow(random.nextDouble(), 1.8) * menu.size())));
            Staff stylist = team.get(random.nextInt(team.size()));
            User customer = regulars.get(random.nextInt(regulars.size()));
            LocalTime time = LocalTime.of(busyHours[random.nextInt(busyHours.length)], random.nextBoolean() ? 0 : 30);
            boolean cancelled = random.nextInt(10) == 0;

            Booking.BookingBuilder booking = Booking.builder()
                .customer(customer).shop(shop).service(service).staff(stylist)
                .bookingDate(day).bookingTime(time).rescheduled(false);
            if (cancelled) {
                booking.status(Booking.BookingStatus.CANCELLED);
            } else {
                booking.status(Booking.BookingStatus.COMPLETED)
                    .paymentStatus(Booking.PaymentStatus.PAID)
                    .paymentMethod(methods[random.nextInt(methods.length)])
                    .amountPaid(service.getPrice())
                    .paidAt(java.time.LocalDateTime.of(day, time).plusMinutes(durationOf(service)));
            }
            bookingRepository.save(booking.build());
        }

        // A couple of upcoming appointments so the owner's inbox isn't empty.
        for (int i = 1; i <= 2; i++) {
            com.stylebook.entity.Service service = menu.get(random.nextInt(menu.size()));
            bookingRepository.save(Booking.builder()
                .customer(regulars.get(random.nextInt(Math.max(1, regulars.size() - 2))))
                .shop(shop).service(service).staff(team.get(i % team.size()))
                .bookingDate(LocalDate.now().plusDays(i)).bookingTime(LocalTime.of(10 + i * 2, 0))
                .status(Booking.BookingStatus.CONFIRMED).rescheduled(false)
                .build());
        }
    }

    private static int durationOf(com.stylebook.entity.Service service) {
        return service.getDurationMinutes() != null ? service.getDurationMinutes() : 30;
    }

    private void loyalty(Shop shop, int visits, int discountPercent) {
        shop.setLoyaltyEnabled(true);
        shop.setLoyaltyVisits(visits);
        shop.setLoyaltyDiscountPercent(discountPercent);
        shopRepository.save(shop);
    }

    /** A newly registered shop that the admin hasn't reviewed yet, for the approval demo. */
    private void seedPendingShop() {
        User owner = userRepository.save(User.builder()
            .fullName("Amina (New Owner)").email("amina@demoshops.com").phone("0244000099")
            .password(demoPasswordHash)
            .role(User.UserRole.OWNER)
            .emailVerified(true)
            .build());
        Shop shop = shopRepository.save(Shop.builder()
            .owner(owner).name("Savelugu Nail & Foot Care").category(Shop.ShopCategory.NAILS).city("Tamale")
            .description("Nail cutting, filing and foot care in Savelugu market. We also come to your shop or home.")
            .latitude(9.6240).longitude(-0.8250)
            .locationDescription("Savelugu, near the market")
            .openingHours(HOURS_STANDARD)
            .coverImageUrl(img("amina-1"))
            .logoUrl(img("logo-amina"))
            .plan(Shop.SubscriptionPlan.FREE)
            .isActive(true).avgRating(0.0).reviewCount(0)
            .approvalStatus("PENDING")
            .build());
        String[][] menu = {{"Nail cutting and filing", "10", "15"}, {"Foot care", "20", "30"}, {"Home visit", "30", "30"}};
        for (String[] sv : menu) {
            serviceRepository.save(com.stylebook.entity.Service.builder()
                .shop(shop).name(sv[0]).price(new BigDecimal(sv[1]))
                .durationMinutes(Integer.parseInt(sv[2])).isActive(true).build());
        }
        for (String g : new String[]{"amina-2", "amina-3"}) {
            shopPhotoRepository.save(ShopPhoto.builder().shop(shop).imageUrl(img(g)).build());
        }
    }

    private void upgrade(Shop shop, Shop.SubscriptionPlan plan) {
        shop.setPlan(plan);
        shopRepository.save(shop);
    }

    private void promo(Shop shop, String image, String details) {
        promoRepository.save(Promo.builder()
            .shop(shop).imageUrl(img(image)).details(details).build());
    }
}
