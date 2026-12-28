"""Print the handbook and questions in a form that is easy to review.

Run from the project folder:  python3 -m experiment.show_data
"""

from experiment.data import load_pages, load_questions


def main():
    print("INVENTED CLINIC. NOT VETERINARY ADVICE.\n")
    for page in load_pages():
        print(f"== {page['codename']} ({page['plain_name']})")
        for section in page["sections"]:
            print(f"  {section['heading']}: {' '.join(section['sentences'])}")
        for change in page["changes"]:
            print(f"  VERSION 2: {change['new']}")
        print()

    for split in ("train", "test"):
        print(f"== {split} questions")
        for q in load_questions():
            if q["split"] == split:
                new = f"  ->  version 2: {q['version_2']['answer']}" if q["version_2"] else ""
                print(f"  {q['id']} [{q['kind']}] {q['question']}  =  {q['answer']}{new}")
        print()


if __name__ == "__main__":
    main()
