/*
  Imposter word packs. Everyday words a table can talk around without giving them away:
  concrete, known across India, nothing mean or grown-up. The topic is the imposter's only hint.
*/

export type Pack = { topic: string; words: readonly string[] };

export const PACKS: readonly Pack[] = [
  {
    topic: "Food",
    words: ["Biryani", "Samosa", "Pizza", "Dosa", "Momos", "Pav bhaji", "Noodles", "Paneer tikka", "Burger", "Idli", "Vada pav", "Pasta", "Khichdi", "Sandwich", "Chole bhature", "Maggi"],
  },
  {
    topic: "Drinks",
    words: ["Chai", "Cold coffee", "Lassi", "Nimbu pani", "Coconut water", "Hot chocolate", "Milkshake", "Filter coffee", "Iced tea", "Sugarcane juice", "Smoothie", "Buttermilk"],
  },
  {
    topic: "Sweets",
    words: ["Gulab jamun", "Ice cream", "Jalebi", "Brownie", "Rasgulla", "Cheesecake", "Kulfi", "Ladoo", "Donut", "Kheer", "Cupcake", "Barfi"],
  },
  {
    topic: "Places",
    words: ["Airport", "Beach", "Hospital", "Library", "Railway station", "Cinema", "Temple", "Gym", "School", "Mall", "Hotel", "Zoo", "Petrol pump", "Wedding hall", "Hill station", "Bank"],
  },
  {
    topic: "At home",
    words: ["Fridge", "Pressure cooker", "Ceiling fan", "Toothbrush", "Pillow", "Remote", "Mirror", "Umbrella", "Bucket", "Alarm clock", "Washing machine", "Sofa", "Charger", "Broom"],
  },
  {
    topic: "Animals",
    words: ["Elephant", "Monkey", "Peacock", "Cat", "Dog", "Crocodile", "Penguin", "Parrot", "Camel", "Tiger", "Snake", "Cow", "Giraffe", "Owl", "Frog", "Dolphin"],
  },
  {
    topic: "Jobs",
    words: ["Doctor", "Teacher", "Pilot", "Chef", "Police officer", "Dentist", "Farmer", "Tailor", "Firefighter", "Barber", "Photographer", "Delivery rider", "Astronaut", "Lawyer"],
  },
  {
    topic: "Sports and games",
    words: ["Cricket", "Football", "Badminton", "Chess", "Kabaddi", "Carrom", "Tennis", "Swimming", "Ludo", "Basketball", "Hockey", "Table tennis", "Kho kho", "Bowling"],
  },
  {
    topic: "Getting around",
    words: ["Auto rickshaw", "Metro", "Bicycle", "Scooter", "Bus", "Train", "Aeroplane", "Boat", "Taxi", "Tractor", "Helicopter", "Skateboard"],
  },
  {
    topic: "Occasions",
    words: ["Birthday", "Wedding", "Diwali", "Holi", "New Year", "Exam day", "First day at work", "Road trip", "Picnic", "Farewell", "Housewarming", "Sleepover"],
  },
  {
    topic: "Things you carry",
    words: ["Wallet", "Keys", "Water bottle", "Sunglasses", "Earphones", "Backpack", "Phone", "Lunch box", "Passport", "Watch", "Shopping bag", "Notebook"],
  },
  {
    topic: "Weather and nature",
    words: ["Rainbow", "Thunderstorm", "Fog", "Volcano", "Waterfall", "Desert", "Snow", "Monsoon", "Sunset", "Earthquake", "Forest", "River"],
  },
];
