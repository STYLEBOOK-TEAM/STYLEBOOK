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
 * Seeds realistic demo shops across Ghanaian cities the first time the app starts.
 * Runs only once — skipped when the marker account already exists.
 * All demo accounts, the admin included, use the DEMO_PASSWORD setting. The local start scripts
 * set it to a simple one; when it is missing, nobody can sign in to them.
 * Images are hand-picked files served from the backend's own /uploads folder.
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

    /** Bump this whenever demo data changes — old data is wiped and reseeded automatically. */
    private static final String SEED_VERSION = "0200000007";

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

        User marker = userRepository.findByEmail("kofi@demoshops.com").orElse(null);
        if (marker != null && SEED_VERSION.equals(marker.getPhone())) {
            System.out.println("[DemoData] Demo shops up to date (version " + SEED_VERSION + ") — skipping.");
            applyDemoPassword();
            return;
        }
        org.springframework.transaction.support.TransactionTemplate tx =
                new org.springframework.transaction.support.TransactionTemplate(txManager);
        if (marker != null) {
            System.out.println("[DemoData] Outdated demo data found — wiping and reseeding...");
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

        Shop kofiShop = seedShop("Kofi", "kofi@demoshops.com", "Kofi's Royal Cuts", Shop.ShopCategory.BARBERSHOP,
            "Accra", 5.6037, -0.1870, "Osu, behind the Night Market", HOURS_BARBER,
            new String[][]{{"Low Fade", "40", "30"}, {"Sakora (Clean Shave)", "30", "25"},
                {"Beard Sculpting", "25", "20"}, {"Hair Dye & Cut", "90", "60"}},
            "n6", new String[]{"n4", "n22", "n16"},
            "n17", "Fresh fades all week 💈 Walk in or book your slot",
            ama, kwame, 5, 4, "Best fade in Osu, hands down.", "Clean shop, booking was smooth and fast.");

        Shop adjoaShop = seedShop("Adjoa", "adjoa@demoshops.com", "Adjoa Glam Studio", Shop.ShopCategory.SALON,
            "Accra", 5.6150, -0.1740, "East Legon, American House junction", HOURS_STANDARD,
            new String[][]{{"Knotless Braids", "350", "180"}, {"Silk Press", "150", "90"},
                {"Wig Installation", "200", "120"}, {"Wash & Treatment", "80", "45"}},
            "n11", new String[]{"n19", "n24", "n7"},
            "n24", "Preview your next color before you commit ✨",
            ama, kwame, 5, 5, "My braids lasted 6 weeks. Perfection.", "Adjoa treats your hair like her own.");

        Shop serenityShop = seedShop("Efua", "efua@demoshops.com", "Serenity Spa & Wellness", Shop.ShopCategory.SPA,
            "Accra", 5.5913, -0.2087, "Airport Residential, near Marina Mall", HOURS_SPA,
            new String[][]{{"Full Body Massage", "250", "90"}, {"Facial Treatment", "180", "60"},
                {"Hot Stone Therapy", "300", "120"}, {"Foot Reflexology", "120", "45"}},
            "n9", new String[]{"n8", "n2", "n12"},
            "n12", "Our wellness shelf just restocked 🌿 Come unwind this weekend",
            ama, kwame, 5, 4, "Left feeling like a new person.", "Very calm atmosphere, professional staff.");

        seedShop("Yaw", "yaw@demoshops.com", "Ash-Town Fades", Shop.ShopCategory.BARBERSHOP,
            "Kumasi", 6.6884, -1.6244, "Ashanti New Town, main road", HOURS_BARBER,
            new String[][]{{"Taper Fade", "35", "30"}, {"Kids' Cut", "20", "20"},
                {"Waves Treatment", "50", "40"}, {"Full Grooming Package", "100", "75"}},
            "n13", new String[]{"n23", "n3", "n17"},
            "n20", "Kumasi's sharpest lines 💯 New Ash-Town designs coming soon",
            ama, kwame, 4, 5, "Sharpest lineup in Kumasi.", "My go-to shop every two weeks.");

        seedShop("Akosua", "akosua@demoshops.com", "Golden Touch Beauty", Shop.ShopCategory.SALON,
            "Kumasi", 6.7000, -1.6163, "Adum, opposite Prempeh Assembly Hall", HOURS_STANDARD,
            new String[][]{{"Ghana Weaving", "120", "120"}, {"Crochet Braids", "180", "150"},
                {"Relaxer & Style", "100", "90"}, {"Bridal Styling", "500", "240"}},
            "n18", new String[]{"n12", "n2", "n11"},
            "n7", "We are OPEN — bridal bookings for December now ❤️",
            ama, kwame, 5, 4, "Did my wedding hair — flawless.", "Fair prices and beautiful work.");

        seedShop("Esi", "esi@demoshops.com", "Harbour City Nails", Shop.ShopCategory.NAILS,
            "Tema", 5.6698, -0.0166, "Community 1, near the roundabout", HOURS_STANDARD,
            new String[][]{{"Gel Manicure", "80", "45"}, {"Acrylic Full Set", "150", "90"},
                {"Pedicure Deluxe", "100", "60"}, {"Nail Art (per design)", "30", "30"}},
            "n1", new String[]{"n24", "n9", "n2"},
            "n10", "Find us at Community 1 💅 Pedicure Tuesdays — 20% off",
            ama, kwame, 4, 4, "My acrylics always last a month.", "Cute designs, gentle hands.");

        Shop meridianShop = seedShop("Kojo", "kojo@demoshops.com", "Meridian Barbers", Shop.ShopCategory.BARBERSHOP,
            "Tema", 5.6790, -0.0080, "Community 25, Meridian Mall area", HOURS_BARBER,
            new String[][]{{"Executive Cut", "60", "40"}, {"Buzz Cut", "25", "15"},
                {"Beard Trim & Line", "30", "20"}, {"Hot Towel Shave", "45", "30"}},
            "n3", new String[]{"n15", "n6", "n22"},
            "n23", "The executive treatment 🤵 Hot towel shaves are back",
            ama, kwame, 5, 4, "Feels like a VIP lounge.", "Quick, clean, professional.");

        seedShop("Abena", "abena@demoshops.com", "Coastal Beauty Lounge", Shop.ShopCategory.SALON,
            "Takoradi", 4.9016, -1.7831, "Market Circle, second floor", HOURS_STANDARD,
            new String[][]{{"Box Braids", "250", "180"}, {"Cornrows", "80", "60"},
                {"Hair Coloring", "200", "120"}, {"Deep Conditioning", "60", "40"}},
            "n5", new String[]{"n10", "n7", "n19"},
            "n15", "Smooth checkout, smoother hair 🌊 See you at Market Circle",
            ama, kwame, 4, 5, "Finally a proper salon in Tadi.", "The color came out exactly as the photo.");

        seedShop("Kwabena", "kwabena@demoshops.com", "Castle View Spa", Shop.ShopCategory.SPA,
            "Cape Coast", 5.1053, -1.2466, "Victoria Road, near the castle", HOURS_SPA,
            new String[][]{{"Swedish Massage", "220", "90"}, {"Aromatherapy Session", "180", "60"},
                {"Body Scrub & Glow", "150", "75"}, {"Head & Shoulder Massage", "90", "30"}},
            "n8", new String[]{"n9", "n18", "n10"},
            "n19", "Front desk ready for your weekend escape 🌅 Student discounts with ID",
            ama, kwame, 5, 5, "Massage with a sea breeze — unreal.", "Worth the trip from Accra.");

        seedShop("Fuseini", "fuseini@demoshops.com", "Northern Kings Barbershop", Shop.ShopCategory.BARBERSHOP,
            "Tamale", 9.4008, -0.8393, "Aboabo Market road", HOURS_BARBER,
            new String[][]{{"King's Fade", "30", "30"}, {"Afro Shape-Up", "25", "25"},
                {"Beard Grooming", "20", "20"}, {"Royal Package", "80", "60"}},
            "n14", new String[]{"n13", "n17", "n4"},
            "n16", "Friday rush? Book your slot ahead and skip the wait 👑",
            ama, kwame, 4, 4, "Tamale's finest, no argument.", "The royal package is worth every cedi.");

        // Loyalty offers: every Nth visit gets a discount.
        loyalty(kofiShop, 5, 20);
        loyalty(adjoaShop, 4, 15);
        loyalty(meridianShop, 6, 25);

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
        upgrade(meridianShop, Shop.SubscriptionPlan.PRO);
        upgrade(serenityShop, Shop.SubscriptionPlan.ENTERPRISE);
        promo(adjoaShop, "n7", "Grand month special — 20% off all braids! Book any braiding service this month and pay 20% less.");
        promo(meridianShop, "n22", "Bring a friend: two Executive Cuts for GHS 100. Weekdays only, book ahead.");
        promo(serenityShop, "n9", "Couples package — book two massages, save GHS 100. Perfect weekend escape.");

        System.out.println("[DemoData] Done — 10 shops with stylists and booking history, 3 promos seeded.");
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

    private Shop seedShop(String ownerFirst, String email, String shopName, Shop.ShopCategory category,
                          String city, double lat, double lng, String locationDesc, String hours,
                          String[][] services, String coverImg, String[] galleryImgs,
                          String postImg, String postCaption,
                          User cust1, User cust2, int rating1, int rating2,
                          String reviewText1, String reviewText2) {
        User owner = User.builder()
            .fullName(ownerFirst + " (Demo Owner)").email(email).phone(SEED_VERSION)
            .password(demoPasswordHash)
            .role(User.UserRole.OWNER)
            .emailVerified(true)
            .build();
        userRepository.save(owner);

        Shop shop = Shop.builder()
            .owner(owner).name(shopName).category(category).city(city)
            .description("One of " + city + "'s favourite spots for " + category.name().toLowerCase()
                + " services. Friendly staff, fair prices, walk-ins welcome.")
            .latitude(lat).longitude(lng)
            .locationDescription(locationDesc)
            .openingHours(hours)
            .coverImageUrl(img(coverImg))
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
            .fullName("Akosua (New Owner)").email("glowup@demoshops.com").phone("0244000099")
            .password(demoPasswordHash)
            .role(User.UserRole.OWNER)
            .emailVerified(true)
            .build());
        Shop shop = shopRepository.save(Shop.builder()
            .owner(owner).name("Glow Up Beauty Bar").category(Shop.ShopCategory.NAILS).city("Kumasi")
            .description("New nail and lash studio in Adum. Gel nails, acrylics and lash extensions.")
            .latitude(6.6885).longitude(-1.6244)
            .locationDescription("Adum, opposite the Kejetia market entrance")
            .openingHours(HOURS_STANDARD)
            .coverImageUrl(img("n13"))
            .plan(Shop.SubscriptionPlan.FREE)
            .isActive(true).avgRating(0.0).reviewCount(0)
            .approvalStatus("PENDING")
            .build());
        String[][] menu = {{"Gel Manicure", "120", "60"}, {"Acrylic Full Set", "200", "90"}, {"Lash Extensions", "180", "90"}};
        for (String[] sv : menu) {
            serviceRepository.save(com.stylebook.entity.Service.builder()
                .shop(shop).name(sv[0]).price(new BigDecimal(sv[1]))
                .durationMinutes(Integer.parseInt(sv[2])).isActive(true).build());
        }
        for (String g : new String[]{"n14", "n15"}) {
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
