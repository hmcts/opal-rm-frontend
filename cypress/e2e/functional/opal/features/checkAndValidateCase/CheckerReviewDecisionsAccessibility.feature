@R1CRmCreateCaseFiles @JIRA-STORY:PO-10625 @JIRA-EPIC:PO-10817 @JIRA-LABEL:create-draft-casefile @retries(0)
Feature: Broad checker decision accessibility journeys
  Each example owns independent live data and applies strict scans at every meaningful visited state.

  @AC1 @accessibility
  Scenario Outline: Verify accessible checker <kind> journey and persisted business outcome
    Then the live checker "<kind>" journey is accessible with its business outcome verified

    @R1CRmAccountDetails
    Examples:
      | kind        |
      | publication |

    Examples:
      | kind      |
      | rejection |

    @PO10625SubmittedOnly
    Examples:
      | kind       |
      | validation |

    @PO10625SubmittedOnly @PO10625Self
    Examples:
      | kind |
      | self |

    @PO10625SubmittedOnly
    Examples:
      | kind   |
      | denied |

    Examples:
      | kind  |
      | stale |

  @AC1 @accessibility @R1CRmAccountDetailsOff
  Scenario: Verify accessible checker publication with a plain-text Respondent account number
    Then the live checker publication journey with a plain-text Respondent account number is accessible

  @AC6 @AC7 @accessibility
  Scenario Outline: Consult accessible checker <status> calendar windows with real outcomes
    When the checker traverses its independent "<status>" outcome calendar accessibly
    Then its real collection and dashboard follow the "<window>" rule

    Examples:
      | status   | window    |
      | REJECTED | unbounded |
      | DELETED  | seven-day |
