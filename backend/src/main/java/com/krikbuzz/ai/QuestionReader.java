package com.krikbuzz.ai;

import com.krikbuzz.ai.Question.OverChoice;
import com.krikbuzz.ai.Question.OverChoice.Kind;
import com.krikbuzz.ai.Question.Topic;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.Player;
import com.krikbuzz.match.Team;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

/** Works out what a question is about with plain rules, so the right data is looked up even without a model. */
@Component
class QuestionReader {

    /** Checked from top to bottom; the first match wins. */
    private static final Map<Topic, Pattern> TOPICS = new LinkedHashMap<>();
    private static final String SCORE_AFTER = "(?:at|after|by|until|till) (?:the )?(?:end of )?(?:the )?(?:over )?(\\d{1,2})"
            + "(?:st|nd|rd|th)?(?: overs?)?|(?:in|first) (\\d{1,2}) overs|power ?play|half ?way";
    // Both "the most expensive over" and "which over was the most expensive".
    private static final String EXPENSIVE_OVER = "(?:expensive|costliest|worst|biggest|highest scoring) over"
            + "|over (?:was |is |went )?(?:for )?(?:the )?(?:most (?:expensive|runs)|costliest|worst|biggest)";
    private static final String CHEAP_OVER = "(?:best|cheapest|tightest) over"
            + "|over (?:was |is |went )?(?:for )?(?:the )?(?:fewest runs|least runs|best|cheapest|tightest)";

    static {
        topic(Topic.TOSS, "toss");
        topic(Topic.PAST_RESULTS, "(last|previous|earlier|past) (match|matches|game|games|result|results)");
        topic(Topic.PROSPECTS, "(who|which team|will|can|could|should|chance|chances|going to|gonna)\\b.*\\b(win|wins|winning|favourite|favorite|favourites|favorites)"
                + "|predict|prediction|probability");
        topic(Topic.RESULT, "who (won|has won)|(did|has|have) \\w+ (win|won)|won the (match|game)|the result|result of|is (the match|the game|it) over|match over");
        topic(Topic.VENUE, "venue|stadium|ground|where is|where are|location");
        topic(Topic.LINE_UP, "playing (xi|11|eleven)|line ?up|squad|who is playing|team list|full team");
        topic(Topic.OPENERS, "openers?|opened|opening (pair|batters|batsmen|stand|partnership)");
        topic(Topic.KEEPERS, "wicket ?keepers?|keepers?|keep(s|ing)? wickets?|behind the stumps");
        topic(Topic.PARTNERSHIP, "partnerships?|stand|added together");
        topic(Topic.EXTRAS, "extras?|wides?|no ?balls?|byes?|leg ?byes?");
        topic(Topic.OVERS_LEFT, "(overs?|balls?|deliveries) (are |is )?(left|remaining|remain|to go|to come)|how (long|much) (is )?left");
        topic(Topic.CHASE, "need|needs|needed|target|require|requires|required|chase|chasing|to win|rrr|equation");
        topic(Topic.SCORE_AFTER, SCORE_AFTER);
        topic(Topic.OVER, "over (number )?\\d+|\\d+(st|nd|rd|th) over|(last|previous|this|current|latest) over"
                + "|" + EXPENSIVE_OVER + "|" + CHEAP_OVER);
        topic(Topic.STRIKE_RATES, "strike ?rates?|(fastest|quickest) (scorer|batter|batsman)");
        topic(Topic.MILESTONES, "fifty|fifties|half ?century|half ?centuries|century|centuries|hundreds?|50s?|100s?");
        topic(Topic.TOP_SCORER, "(top|highest|leading|best|most) (run )?(scorer|scorers|score by|batter|batsman|batters|batsmen|runs|individual)"
                + "|who (has )?(scored|made) (the )?most|scored the most|highest individual");
        topic(Topic.BEST_BOWLER, "(best|top|leading|most economical|cheapest) (bowler|bowlers|bowling|figures)"
                + "|most wickets|bowling (best|well)|economical|leading wicket|wicket taker");
        topic(Topic.BOUNDARIES, "boundary|boundaries|fours?|sixes|six|sixers?|4s|6s");
        topic(Topic.WICKETS, "wickets?|got out|get out|is out|was out|are out|dismissed|dismissal|fell|fallen|lost");
        topic(Topic.AT_THE_CREASE, "at the crease|on strike|striker|(who|what).* (batting|bowling)|in the middle|batting now|bowling now");
        topic(Topic.RUN_RATE, "run ?rate|crr|per over|scoring rate");
        topic(Topic.SCORE, "score|scores|scored|total|runs|make|made|post|posted|going on|happening|happened|status|situation|update|summary|winning|ahead|leading"
                + "|how (is|are|did|have|has) \\w+ (doing|going|do|done|playing)|how is it");
    }

    private static void topic(Topic topic, String pattern) {
        TOPICS.put(topic, Pattern.compile("\\b(?:" + pattern + ")\\b"));
    }

    private static final Pattern FIRST_INNINGS = Pattern.compile("\\b(first|1st) (innings|inning|half)\\b");
    private static final Pattern SECOND_INNINGS = Pattern.compile("\\b(second|2nd) (innings|inning|half)\\b");
    private static final Pattern AFTER_NUMBER = Pattern.compile("\\b(?:" + SCORE_AFTER + ")\\b");
    private static final Pattern OVER_NUMBER =
            Pattern.compile("\\bover (?:number )?(\\d{1,2})\\b|\\b(\\d{1,2})(?:st|nd|rd|th) over\\b");
    private static final Pattern SUBJECT = Pattern.compile(
            "\\b(?:has|have|did|does|is|was|for|by|about|against|of|will)\\s+([a-z]+(?:\\s+[a-z]+)?)\\s+"
                    + "(?:score|scored|scoring|make|made|hit|take|taken|took|get|got|bowl|bowled|bowling|bat|batted"
                    + "|batting|concede|conceded|do|done|doing|playing|out|play)\\b");
    private static final Pattern NAME = Pattern.compile("(?<=[a-z,'\u2019] )[A-Z][a-z]{2,}");
    /** Words that look like a misspelt surname, such as "start" for Starc. */
    private static final Set<String> NOT_A_NAME =
            Set.of("start", "march", "match", "party", "short", "smart", "point", "plant", "panda", "since", "singe");
    private static final Set<String> ORDINARY_WORDS = Set.of(("a all an and any anybody anyone are at average ball balls "
            + "bat batsman batsmen batted batter batters batting been before being best better between big both bowl "
            + "bowled bowler bowlers bowling boundaries boundary but by captain chase chasing crease current currently "
            + "did do does down each either end ever every everybody everyone extras far few field fielding first for "
            + "fours from game good had has have he her him his home how i in innings is it its itself keeper last "
            + "latest left many match me middle more most much my need next no nobody non not now of off on one ones "
            + "only opener openers opening opponent opponents opposition or other our out over overs pair part "
            + "partnership people per person player players pretty previous rate really right run runs score second she "
            + "side sides six sixes so some somebody someone spinner spinners still strike striker team teams than that "
            + "the their them then there these they third this those three through to today together top total two "
            + "umpire umpires up us very was we well were what when where which who whole whom whose why wicket "
            + "wicketkeeper wickets will win winning with won year yet you your pacer pacers seamer seamers fast slow "
            + "guys lads boys men blue monday tuesday wednesday thursday friday saturday sunday yesterday tomorrow "
            + "tonight weather").split(" "));

    Question read(String text, Match match) {
        String lower = text.toLowerCase(Locale.ROOT).replaceAll("['\u2019]s\\b", "").replaceAll("[^a-z0-9.]+", " ")
                .replaceAll("\\.(?!\\d)", " ").strip();
        List<Player> players = playersIn(lower.replace("head to head", ""), match);
        String teamId = teamIn(lower, match);
        Topic topic = topicOf(lower, players, match);
        String stranger = players.isEmpty() ? strangerIn(text, lower, match) : null;
        Integer innings = FIRST_INNINGS.matcher(lower).find() ? Integer.valueOf(1)
                : SECOND_INNINGS.matcher(lower).find() ? Integer.valueOf(2) : null;
        return new Question(text, topic, players, teamId, innings,
                topic == Topic.SCORE_AFTER ? afterOverIn(lower) : overIn(lower), stranger);
    }

    private static Topic topicOf(String lower, List<Player> players, Match match) {
        Topic byWords = TOPICS.entrySet().stream()
                .filter(entry -> entry.getValue().matcher(lower).find())
                .map(Map.Entry::getKey).findFirst().orElse(Topic.OTHER);
        // A question about a role or a fact is answered from that fact, even when it also names a player: "Who keeps
        // wicket? Is it Pant?" is about the keeper, not about everything Pant has done in the game.
        if (players.isEmpty() || byWords == Topic.TOSS || byWords == Topic.PARTNERSHIP || byWords == Topic.PROSPECTS
                || byWords == Topic.KEEPERS) {
            return byWords;
        }
        Team home = match.getTeams().getFirst();
        long atHome = players.stream().filter(home.players()::contains).count();
        return players.size() >= 2 && atHome > 0 && atHome < players.size() ? Topic.HEAD_TO_HEAD : Topic.PLAYER;
    }

    private static OverChoice afterOverIn(String lower) {
        Matcher after = AFTER_NUMBER.matcher(lower);
        after.find();
        String number = after.group(1) != null ? after.group(1) : after.group(2);
        if (number != null) {
            return new OverChoice(Kind.AFTER, Integer.valueOf(number));
        }
        return new OverChoice(Kind.AFTER, after.group().startsWith("power") ? 6 : 10);
    }

    private static OverChoice overIn(String lower) {
        Matcher number = OVER_NUMBER.matcher(lower);
        if (number.find()) {
            return new OverChoice(Kind.NUMBERED,
                    Integer.valueOf(number.group(1) != null ? number.group(1) : number.group(2)));
        }
        if (Pattern.compile("\\b(this|current) over\\b").matcher(lower).find()) {
            return new OverChoice(Kind.CURRENT, null);
        }
        if (Pattern.compile("\\b(?:" + EXPENSIVE_OVER + ")\\b").matcher(lower).find()) {
            return new OverChoice(Kind.MOST_EXPENSIVE, null);
        }
        if (Pattern.compile("\\b(?:" + CHEAP_OVER + ")\\b").matcher(lower).find()) {
            return new OverChoice(Kind.CHEAPEST, null);
        }
        return new OverChoice(Kind.LAST, null);
    }

    private static String teamIn(String lower, Match match) {
        for (Team team : match.getTeams()) {
            for (String name : List.of(team.name(), team.shortName(), team.name().substring(0, 3) + "sies",
                    team.name() + "ns")) {
                if (Pattern.compile("\\b" + name.toLowerCase(Locale.ROOT) + "\\b").matcher(lower).find()) {
                    return team.id();
                }
            }
        }
        return null;
    }

    /**
     * Finds players by first name, surname or both, and forgives small typos. A name that several players share means
     * all of them, unless the other half of the name settles it: "Yadav" is two players, "Kuldeep Yadav" is one.
     */
    private static List<Player> playersIn(String lower, Match match) {
        List<String> words = Arrays.asList(lower.split(" "));
        List<Player> all = match.getTeams().stream().flatMap(team -> team.players().stream()).toList();
        List<Player> bySurname = all.stream()
                .filter(player -> words.stream().anyMatch(word -> isName(word, player.surname()))).toList();
        List<Player> byFirstName = all.stream()
                .filter(player -> words.stream().anyMatch(word -> isName(word, firstName(player)))).toList();
        List<Player> inFull = bySurname.stream().filter(byFirstName::contains).toList();
        return all.stream()
                .filter(player -> inFull.contains(player)
                        || bySurname.contains(player)
                                && inFull.stream().noneMatch(other -> other.surname().equals(player.surname()))
                        || byFirstName.contains(player)
                                && inFull.stream().noneMatch(other -> firstName(other).equals(firstName(player))))
                .toList();
    }

    private static String firstName(Player player) {
        return player.fullName().substring(0, player.fullName().indexOf(' '));
    }

    private static boolean isName(String word, String name) {
        String wanted = name.toLowerCase(Locale.ROOT);
        if (word.equals(wanted)) {
            return true;
        }
        return wanted.length() >= 5 && word.length() >= 5 && !NOT_A_NAME.contains(word) && oneTypoApart(word, wanted);
    }

    /** True for one wrong, missing or extra letter, or two swapped ones, as in "kholi". */
    private static boolean oneTypoApart(String a, String b) {
        if (Math.abs(a.length() - b.length()) > 1) {
            return false;
        }
        int start = 0;
        while (start < Math.min(a.length(), b.length()) && a.charAt(start) == b.charAt(start)) {
            start++;
        }
        String restA = a.substring(start);
        String restB = b.substring(start);
        if (a.length() > b.length()) {
            return restA.substring(1).equals(restB);
        }
        if (a.length() < b.length()) {
            return restB.substring(1).equals(restA);
        }
        boolean swapped = restA.length() >= 2 && restA.charAt(0) == restB.charAt(1) && restA.charAt(1) == restB.charAt(0)
                && restA.substring(2).equals(restB.substring(2));
        return swapped || !restA.isEmpty() && restA.substring(1).equals(restB.substring(1));
    }

    /** Finds someone who is asked about but is not in the match, so that no other number is passed off as theirs. */
    private static String strangerIn(String original, String lower, Match match) {
        Matcher name = NAME.matcher(original);
        while (name.find()) {
            if (isUnknown(name.group().toLowerCase(Locale.ROOT), match)) {
                return name.group();
            }
        }
        Matcher subject = SUBJECT.matcher(lower);
        while (subject.find()) {
            for (String word : subject.group(1).split(" ")) {
                if (word.length() >= 4 && isUnknown(word, match)) {
                    return Character.toUpperCase(word.charAt(0)) + word.substring(1);
                }
            }
        }
        return null;
    }

    private static boolean isUnknown(String word, Match match) {
        return !ORDINARY_WORDS.contains(word)
                && !(match.getTitle() + " " + match.getVenue()).toLowerCase(Locale.ROOT).contains(word)
                && teamIn(word, match) == null
                && TOPICS.values().stream().noneMatch(pattern -> pattern.matcher(word).find());
    }
}
